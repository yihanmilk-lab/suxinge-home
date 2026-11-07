import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import { ROLE_PROFILES } from '../persona/roles.js';
import type { PageDto, PreferencesDto, SavedRoleDto } from './persistence.dto.js';
import type { Viewer } from './session.service.js';

const DAY = 86400000;
type Transaction = Prisma.TransactionClient;
type SavedRole = SavedRoleDto & { id: string };
type Reply = { reply: string; source: string; model: string };

export function personaFor(role: SavedRole) {
  return {
    id: role.id, name: role.name, tagline: role.description,
    persona: `你是素心阁的「${role.name}」。${role.description}。特质：${role.traits.join('、')}。说话方式：${role.speakingStyle}。回应方式：${role.responseStyle}。称呼对方「${role.salutation || '你'}」。`,
    validation: [`${role.name}听着呢。`, '嗯，我记下了。'],
    gesture: ['我们接着说吧。', '我陪着你。'],
    tone: { pace: role.speakingStyle, warmth: 0.8, guidance: role.responseStyle },
  };
}

@Injectable()
export class PersistenceService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  profile(viewer: Viewer) {
    return { id: viewer.id, authenticated: Boolean(viewer.username), username: viewer.username ?? null,
      saveHistory: viewer.saveHistory, retentionDays: viewer.retentionDays, expiresAt: viewer.expiresAt };
  }

  private async locked<T>(viewer: Viewer, callback: (tx: Transaction, user: Viewer) => Promise<T>) {
    return this.database.require().$transaction(async tx => {
      // Preference changes, deletion and delayed AI replies must agree on one consent version.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${viewer.id}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({ where: { id: viewer.id } });
      if (!user || (user.expiresAt && user.expiresAt <= new Date())) throw new NotFoundException('当前身份已失效，请刷新页面');
      if (viewer.sessionId && !await tx.session.findFirst({ where: { id: viewer.sessionId, userId: user.id, expiresAt: { gt: new Date() } }, select: { id: true } })) {
        throw new NotFoundException('当前会话已退出，请刷新页面');
      }
      return callback(tx, user);
    });
  }

  async preferences(viewer: Viewer, body: PreferencesDto) {
    return this.locked(viewer, async (tx, user) => {
      const days = body.retentionDays ?? user.retentionDays;
      const saveHistory = body.saveHistory ?? user.saveHistory;
      const updated = await tx.user.update({ where: { id: user.id }, data: { saveHistory, retentionDays: days, historyVersion: { increment: 1 } } });
      if (!saveHistory) {
        await tx.conversation.deleteMany({ where: { userId: user.id } });
        await tx.safetyEvent.deleteMany({ where: { userId: user.id } });
      } else if (days !== user.retentionDays) {
        await tx.$executeRaw`UPDATE conversations SET "expiresAt" = "createdAt" + ${days} * INTERVAL '1 day' WHERE "userId" = ${user.id}::uuid`;
        await tx.conversation.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } });
      }
      return this.profile(updated);
    });
  }

  async clearData(viewer: Viewer) {
    await this.locked(viewer, async tx => {
      await tx.conversation.deleteMany({ where: { userId: viewer.id } });
      await tx.role.deleteMany({ where: { userId: viewer.id } });
      await tx.creation.deleteMany({ where: { userId: viewer.id } });
      await tx.safetyEvent.deleteMany({ where: { userId: viewer.id } });
      await tx.user.update({ where: { id: viewer.id }, data: { saveHistory: false, historyVersion: { increment: 1 } } });
    });
    return { ok: true };
  }

  async eraseIdentity(viewer: Viewer) {
    await this.locked(viewer, tx => tx.user.delete({ where: { id: viewer.id } }));
    return { ok: true };
  }

  async roles(viewer?: Viewer) {
    const builtins = Object.values(ROLE_PROFILES).map(role => ({
      ...role, description: role.tagline, traits: [role.tone.guidance],
      speakingStyle: role.tone.pace, responseStyle: role.tone.guidance,
      salutation: role.id === 'niangqin' ? '小乖' : '亲爱的',
      image: role.id === 'xiaoguai' ? '/reference-studio/role-xiaoguai.webp' : '/reference-studio/role-suxin.webp',
      custom: false,
    }));
    if (!viewer) return { roles: builtins };
    const saved = await this.database.require().role.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: 'asc' } });
    const mapped = saved.map(role => this.roleResponse(role));
    return { roles: [...builtins.filter(role => !mapped.some(item => item.id === role.id)), ...mapped] };
  }

  private roleResponse(role: { key: string; name: string; description: string; traits: string[]; speakingStyle: string; responseStyle: string; salutation: string; image: string }) {
    return { id: role.key, name: role.name, description: role.description, traits: role.traits,
      speakingStyle: role.speakingStyle, responseStyle: role.responseStyle, salutation: role.salutation, image: role.image, custom: true };
  }

  async saveRole(viewer: Viewer, key: string, body: SavedRoleDto) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(key)) throw new BadRequestException('角色标识格式无效');
    if (body.image && !body.image.startsWith('/') && !body.image.startsWith('https://')) throw new BadRequestException('角色图片须为站内路径或 HTTPS 地址');
    return this.locked(viewer, async tx => {
      const data = { name: body.name, description: body.description, traits: body.traits,
        speakingStyle: body.speakingStyle, responseStyle: body.responseStyle, salutation: body.salutation,
        image: body.image || '/reference-studio/role-new.webp' };
      const existing = await tx.role.findUnique({ where: { userId_key: { userId: viewer.id, key } } });
      if (!existing && await tx.role.count({ where: { userId: viewer.id } }) >= 20) throw new ConflictException('最多保存 20 个角色，请先删除不用的角色');
      const role = await tx.role.upsert({ where: { userId_key: { userId: viewer.id, key } },
        create: { userId: viewer.id, key, ...data }, update: data });
      return { role: this.roleResponse(role) };
    });
  }

  async deleteRole(viewer: Viewer, key: string) {
    await this.locked(viewer, async tx => {
      const result = await tx.role.deleteMany({ where: { userId: viewer.id, key } });
      if (!result.count) throw new NotFoundException('角色不存在');
    });
    return { ok: true };
  }

  async rolePersona(viewer: Viewer | undefined, roleId: string) {
    if (!viewer) return undefined;
    const role = await this.database.require().role.findUnique({ where: { userId_key: { userId: viewer.id, key: roleId } } });
    return role ? personaFor(this.roleResponse(role)) : undefined;
  }

  async conversation(viewer: Viewer, id: string) {
    const conversation = await this.database.require().conversation.findFirst({ where: { id, userId: viewer.id, expiresAt: { gt: new Date() } } });
    if (!conversation) throw new NotFoundException('会话不存在或已过期');
    return conversation;
  }

  async conversations(viewer: Viewer, page: PageDto) {
    const before = page.before ? await this.conversation(viewer, page.before) : undefined;
    const conversations = await this.database.require().conversation.findMany({
      where: { userId: viewer.id, expiresAt: { gt: new Date() }, ...(before ? { OR: [
        { updatedAt: { lt: before.updatedAt } }, { updatedAt: before.updatedAt, id: { lt: before.id } },
      ] } : {}) },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: page.limit + 1,
      select: { id: true, roleId: true, title: true, createdAt: true, updatedAt: true, expiresAt: true },
    });
    return { conversations: conversations.slice(0, page.limit), hasMore: conversations.length > page.limit };
  }

  async messages(viewer: Viewer, id: string, page: PageDto) {
    await this.conversation(viewer, id);
    const db = this.database.require();
    const before = page.before ? await db.message.findFirst({ where: { id: page.before, conversationId: id } }) : undefined;
    if (page.before && !before) throw new NotFoundException('消息不存在');
    const rows = await db.message.findMany({ where: { conversationId: id, ...(before ? { position: { lt: before.position } } : {}) },
      orderBy: { position: 'desc' }, take: page.limit + 1,
      select: { id: true, from: true, text: true, createdAt: true },
    });
    return { messages: rows.slice(0, page.limit).reverse(), hasMore: rows.length > page.limit };
  }

  async deleteConversation(viewer: Viewer, id: string) {
    await this.locked(viewer, async tx => {
      const result = await tx.conversation.deleteMany({ where: { id, userId: viewer.id } });
      if (!result.count) throw new NotFoundException('会话不存在');
    });
    return { ok: true };
  }

  async appendReply(viewer: Viewer, conversationId: string | undefined, roleId: string, message: string, result: Reply) {
    return this.locked(viewer, async (tx, user) => {
      if (!user.saveHistory || user.historyVersion !== viewer.historyVersion) return { persisted: false };
      let conversation;
      if (conversationId) {
        conversation = await tx.conversation.findFirst({ where: { id: conversationId, userId: user.id, expiresAt: { gt: new Date() } } });
        // A reply completing after deletion must not recreate a deleted conversation.
        if (!conversation) return { persisted: false };
      } else {
        conversation = await tx.conversation.create({ data: { userId: user.id, roleId, title: message.slice(0, 60), expiresAt: new Date(Date.now() + user.retentionDays * DAY) } });
      }
      const last = await tx.message.aggregate({ where: { conversationId: conversation.id }, _max: { position: true } });
      const position = (last._max.position ?? 0) + 1;
      await tx.message.createMany({ data: [
        { conversationId: conversation.id, position, from: 'me', text: message },
        { conversationId: conversation.id, position: position + 1, from: 'rabbit', text: result.reply, source: result.source.slice(0, 32), model: result.model.slice(0, 120) },
      ] });
      await tx.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
      return { conversationId: conversation.id, persisted: true };
    });
  }

  async safetyEvent(viewer: Viewer | undefined, channel: string) {
    if (!viewer?.saveHistory) return;
    await this.locked(viewer, async (tx, user) => {
      if (!user.saveHistory || user.historyVersion !== viewer.historyVersion) return;
      await tx.safetyEvent.create({ data: { userId: user.id, level: 'high-risk', action: 'blocked', channel, expiresAt: new Date(Date.now() + 7 * DAY) } });
    });
  }
}
