import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { ChatDto } from '../api/api.dto.js';
import { PersistenceService, personaFor } from '../persistence/persistence.service.js';
import type { Viewer } from '../persistence/session.service.js';
import { generateAiReply } from '../replyChain.js';
import { SafetyService } from '../safety/safety.service.js';
import { ROLE_PROFILES } from '../persona/roles.js';

@Injectable()
export class ChatService {
  constructor(@Inject(PersistenceService) private readonly persistence: PersistenceService,
    @Inject(SafetyService) private readonly safety: SafetyService) {}

  async reply(body: ChatDto, viewer?: Viewer) {
    const roleId = body.roleId || 'niangqin';
    let memory = body.memory || [];
    if (body.conversationId) {
      if (!viewer) throw new BadRequestException('数据库不可用，无法继续已保存的会话');
      const conversation = await this.persistence.conversation(viewer, body.conversationId);
      if (conversation.roleId !== roleId) throw new BadRequestException('切换角色时请新建会话');
      const page = await this.persistence.messages(viewer, body.conversationId, { limit: 5 });
      memory = page.messages.map(item => ({ summary: item.text.slice(0, 500) }));
    }
    const unsafe = [body.message, ...memory.flatMap(item => [item.summary || '', ...(item.keywords ?? [])])]
      .some(text => this.safety.blocked(text));
    if (unsafe) {
      // Safety output must still be returned if the event store is temporarily unavailable.
      await this.persistence.safetyEvent(viewer, 'chat').catch(() => undefined);
      const safety = this.safety.response();
      return { reply: safety.safetyMessage, roleId, roleName: '安全支持', source: 'safety-router', model: 'local',
        latency: 0, degraded: false, persisted: false, ...safety };
    }
    const savedRole = await this.persistence.rolePersona(viewer, roleId);
    const customRole = savedRole ?? this.transientRole(roleId, body.customRole);
    if (!customRole && !Object.hasOwn(ROLE_PROFILES, roleId)) throw new BadRequestException('该角色已删除或不存在，请选择角色并新建会话');
    const result = await generateAiReply({ payload: { message: body.message, roleId, memory, customRole } });
    // Provider diagnostics can contain upstream response details; keep the public contract stable.
    const { error: _providerError, ...publicResult } = result;
    if (!viewer?.saveHistory) return { ...publicResult, persisted: false };
    try {
      const saved = await this.persistence.appendReply(viewer, body.conversationId, roleId, body.message, result);
      return { ...publicResult, ...saved };
    } catch {
      return { ...publicResult, persisted: false, persistenceError: '本次回复未能保存，请稍后重试' };
    }
  }

  private transientRole(id: string, input?: Record<string, unknown>) {
    if (!input) return undefined;
    const field = (key: string, max: number, fallback = '') => typeof input[key] === 'string' ? input[key].trim().slice(0, max) : fallback;
    const name = field('name', 24);
    if (!name) throw new BadRequestException('自定义角色缺少名称');
    return personaFor({ id, name, description: field('tagline', 160), traits: [], speakingStyle: field('speakingStyle', 160, '温柔'),
      responseStyle: field('relation', 160, '陪伴为主'), salutation: '你' });
  }
}
