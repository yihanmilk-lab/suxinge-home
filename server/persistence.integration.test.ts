import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type { NestExpressApplication } from '@nestjs/platform-express';

type Profile = { id: string; saveHistory: boolean; retentionDays: number; expiresAt: string };
type ChatReply = { reply: string; roleId: string; roleName: string; source: string; persisted: boolean; conversationId?: string; safetyClass?: string };
type Message = { id: string; from: string; text: string; createdAt: string };
type Conversation = { id: string; roleId: string; title: string; expiresAt: string };
type CompanionRole = {
  id: string; name: string; description: string; traits: string[]; speakingStyle: string;
  responseStyle: string; salutation: string; image?: string; custom?: boolean;
};
type RequestOptions = { method?: string; body?: unknown; headers?: Record<string, string> };

test('PostgreSQL persistence API', {
  skip: process.env.DATABASE_URL ? false : 'DATABASE_URL is unset; run npm run db:test against a migrated local test database',
  timeout: 120000,
}, async t => {
  // This suite must never spend model credits or depend on an external AI service.
  const previousProvider = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'local';
  const { createApplication } = await import('./application.js');
  const { DatabaseService } = await import('./database/database.service.js');
  const { PersistenceService } = await import('./persistence/persistence.service.js');
  const app: NestExpressApplication = await createApplication({ logger: false, staticAssets: false });
  const accounts = new Set<Client>();
  const createdUserIds = new Set<string>();
  let baseUrl = '';

  class Client {
    cookie = '';

    async request<T = Record<string, unknown>>(path: string, options: RequestOptions = {}) {
      const headers: Record<string, string> = { ...options.headers };
      if (this.cookie) headers.Cookie = this.cookie;
      if (options.body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${baseUrl}/api${path}`, {
        method: options.method ?? 'GET', headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) this.cookie = setCookie.split(';', 1)[0];
      const body = await response.json() as T;
      return { response, body };
    }

    async profile() {
      const result = await this.request<Profile>('/me');
      assert.equal(result.response.status, 200);
      createdUserIds.add(result.body.id);
      return result;
    }
  }

  const client = () => {
    const account = new Client();
    accounts.add(account);
    return account;
  };

  t.after(async () => {
    try {
      for (const account of accounts) {
        if (account.cookie) await account.request('/me', { method: 'DELETE' });
      }
      // Expired sessions deliberately lose their cookie identity; remove only IDs created by this suite.
      if (createdUserIds.size && app.get(DatabaseService).ready) {
        await app.get(DatabaseService).require().user.deleteMany({ where: { id: { in: [...createdUserIds] } } });
      }
    } finally {
      await app.close();
      if (previousProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = previousProvider;
    }
  });

  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
  const database = app.get(DatabaseService);
  assert.equal(database.ready, true, 'the integration database must be migrated and reachable');
  const db = database.require();

  async function enableHistory(account: Client, retentionDays = 7) {
    const result = await account.request<Profile>('/me/preferences', {
      method: 'PATCH', body: { saveHistory: true, retentionDays },
    });
    assert.equal(result.response.status, 200);
    assert.equal(result.body.saveHistory, true);
    assert.equal(result.body.retentionDays, retentionDays);
    return result.body;
  }

  async function chat(account: Client, message: string, conversationId?: string) {
    const result = await account.request<ChatReply>('/chat', {
      method: 'POST', body: { message, roleId: 'suxin-rabbit', ...(conversationId ? { conversationId } : {}) },
    });
    assert.equal(result.response.status, 200, JSON.stringify(result.body));
    assert.ok(result.body.reply);
    return result.body;
  }

  const role = (id: string): CompanionRole => ({
    id, name: '集成测试角色', description: '只用于验证角色持久化', traits: ['温柔', '耐心'],
    speakingStyle: '简短自然', responseStyle: '认真倾听', salutation: '朋友',
    image: '/reference-studio/role-new.webp', custom: true,
  });

  await t.test('database timestamps use real UTC instants regardless of the server time zone', async () => {
    const account = client();
    const { body } = await account.profile();
    const [stored] = await db.$queryRaw<{ timezone: string; created: number; expires: number }[]>`
      SELECT current_setting('TimeZone') AS timezone,
        (EXTRACT(EPOCH FROM "createdAt") * 1000)::double precision AS created,
        (EXTRACT(EPOCH FROM "expiresAt") * 1000)::double precision AS expires
      FROM users WHERE id = ${body.id}::uuid`;
    assert.equal(stored.timezone, 'UTC');
    assert.ok(Math.abs(stored.created - Date.now()) < 10000, 'stored creation must match the real clock, not a shifted round-trip');
    assert.ok(Math.abs(stored.expires - Date.now() - 30 * 86400000) < 10000);
    await enableHistory(account, 7);
    const reply = await chat(account, '时间测试：今天慢慢来');
    const [conversation] = await db.$queryRaw<{ duration: number }[]>`
      SELECT EXTRACT(EPOCH FROM ("expiresAt" - "createdAt"))::double precision AS duration
      FROM conversations WHERE id = ${reply.conversationId}::uuid`;
    assert.ok(Math.abs(conversation.duration - 7 * 86400) < 10);
  });

  await t.test('anonymous identity uses an HttpOnly cookie and defaults to no history', async () => {
    const account = client();
    const { response, body } = await account.profile();
    assert.equal(body.saveHistory, false);
    assert.equal(body.retentionDays, 30);
    const cookie = response.headers.get('set-cookie') ?? '';
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\/api/i);
    const token = account.cookie.split('=', 2)[1];
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    const sessions = await db.session.findMany({ where: { userId: body.id } });
    assert.equal(sessions.length, 1);
    assert.match(sessions[0].tokenHash, /^[a-f0-9]{64}$/);
    assert.notEqual(sessions[0].tokenHash, token);
    assert.ok(!JSON.stringify(body).includes('tokenHash'));
    assert.equal((await account.profile()).body.id, body.id);

    const reply = await chat(account, '今天的阳光很暖');
    assert.equal(reply.source, 'local-fallback');
    assert.equal(reply.persisted, false);
    assert.equal(reply.conversationId, undefined);
    assert.equal(await db.conversation.count({ where: { userId: body.id } }), 0);
  });

  await t.test('consent persists message pairs, resumes a conversation, paginates and deletes it', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    await enableHistory(account);
    const first = await chat(account, '我想记录今天的小确幸');
    assert.equal(first.persisted, true);
    assert.equal(first.roleId, 'suxin-rabbit');
    assert.ok(first.conversationId);
    const conversationId = first.conversationId;
    const second = await chat(account, '还有一杯很好喝的茶', conversationId);
    assert.equal(second.conversationId, conversationId);
    assert.equal(second.persisted, true);

    const list = await account.request<{ conversations: Conversation[]; hasMore: boolean }>('/conversations');
    assert.equal(list.response.status, 200);
    assert.equal(list.body.conversations.length, 1);
    assert.equal(list.body.conversations[0].id, conversationId);
    assert.equal(list.body.conversations[0].roleId, 'suxin-rabbit');
    const expiresAt = new Date(list.body.conversations[0].expiresAt).getTime();
    assert.ok(Math.abs(expiresAt - Date.now() - 7 * 86400000) < 10000);

    const messages = await account.request<{ messages: Message[]; hasMore: boolean }>(`/conversations/${conversationId}/messages`);
    assert.equal(messages.response.status, 200);
    assert.deepEqual(messages.body.messages.map(message => [message.from, message.text]), [
      ['me', '我想记录今天的小确幸'], ['rabbit', first.reply], ['me', '还有一杯很好喝的茶'], ['rabbit', second.reply],
    ]);
    const latest = await account.request<{ messages: Message[]; hasMore: boolean }>(`/conversations/${conversationId}/messages?limit=2`);
    assert.equal(latest.body.hasMore, true);
    assert.deepEqual(latest.body.messages.map(message => message.id), messages.body.messages.slice(2).map(message => message.id));
    const older = await account.request<{ messages: Message[]; hasMore: boolean }>(`/conversations/${conversationId}/messages?limit=2&before=${latest.body.messages[0].id}`);
    assert.equal(older.body.hasMore, false);
    assert.deepEqual(older.body.messages.map(message => message.id), messages.body.messages.slice(0, 2).map(message => message.id));

    const removed = await account.request(`/conversations/${conversationId}`, { method: 'DELETE' });
    assert.equal(removed.response.status, 200);
    assert.equal(await db.message.count({ where: { conversationId } }), 0);
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
    assert.equal((await account.request(`/conversations/${conversationId}/messages`)).response.status, 404);
  });

  await t.test('another cookie cannot read, append to or delete an owned conversation', async () => {
    const owner = client();
    const stranger = client();
    await owner.profile();
    await stranger.profile();
    await enableHistory(owner);
    await enableHistory(stranger);
    const reply = await chat(owner, '这是只属于当前身份的记录');
    assert.ok(reply.conversationId);
    const id = reply.conversationId;
    assert.equal((await stranger.request(`/conversations/${id}/messages`)).response.status, 404);
    assert.equal((await stranger.request(`/conversations/${id}`, { method: 'DELETE' })).response.status, 404);
    const forged = await stranger.request('/chat', { method: 'POST', body: { message: '尝试接续', conversationId: id } });
    assert.equal(forged.response.status, 404);
    assert.equal(await db.message.count({ where: { conversationId: id } }), 2);
  });

  await t.test('custom roles round-trip and remain isolated by cookie', async () => {
    const owner = client();
    const stranger = client();
    await owner.profile();
    await stranger.profile();
    const id = `test_${randomUUID()}`;
    const saved = await owner.request<{ role: CompanionRole }>(`/roles/${id}`, { method: 'PUT', body: role(id) });
    assert.equal(saved.response.status, 200, JSON.stringify(saved.body));
    assert.deepEqual(saved.body.role, role(id));
    const visible = await owner.request<{ roles: CompanionRole[] }>('/roles');
    assert.deepEqual(visible.body.roles.find(item => item.id === id), role(id));
    const hidden = await stranger.request<{ roles: CompanionRole[] }>('/roles');
    assert.equal(hidden.body.roles.some(item => item.id === id), false);
    assert.equal((await stranger.request(`/roles/${id}`, { method: 'DELETE' })).response.status, 404);
    assert.equal((await owner.request(`/roles/${id}`, { method: 'DELETE' })).response.status, 200);
    assert.equal((await owner.request<{ roles: CompanionRole[] }>('/roles')).body.roles.some(item => item.id === id), false);
  });

  await t.test('chat uses the saved custom role identity and persists its role ID', async () => {
    const account = client();
    await account.profile();
    await enableHistory(account);
    const id = `test_${randomUUID()}`;
    const savedRole = role(id);
    assert.equal((await account.request(`/roles/${id}`, { method: 'PUT', body: savedRole })).response.status, 200);
    const reply = await account.request<ChatReply>('/chat', {
      method: 'POST', body: { message: '请陪我聊一会儿', roleId: id },
    });
    assert.equal(reply.response.status, 200);
    assert.equal(reply.body.roleId, id);
    assert.equal(reply.body.roleName, savedRole.name);
    assert.equal(reply.body.source, 'local-fallback');
    assert.equal(reply.body.persisted, true);
    assert.ok(reply.body.conversationId);
    const conversation = await db.conversation.findUniqueOrThrow({ where: { id: reply.body.conversationId } });
    assert.equal(conversation.roleId, id);
  });

  await t.test('shorter retention recomputes expiry from creation time and purges older conversations', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    await enableHistory(account, 30);
    const old = await chat(account, '十天前的记录');
    const recent = await chat(account, '三天前的记录');
    assert.ok(old.conversationId);
    assert.ok(recent.conversationId);
    const now = Date.now();
    const recentCreatedAt = new Date(now - 3 * 86400000);
    await db.conversation.update({ where: { id: old.conversationId }, data: { createdAt: new Date(now - 10 * 86400000) } });
    await db.conversation.update({ where: { id: recent.conversationId }, data: { createdAt: recentCreatedAt } });
    const changed = await account.request<Profile>('/me/preferences', { method: 'PATCH', body: { retentionDays: 7 } });
    assert.equal(changed.response.status, 200);
    assert.equal(changed.body.retentionDays, 7);
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 1);
    assert.equal(await db.message.count({ where: { conversationId: old.conversationId } }), 0);
    const remaining = await db.conversation.findUniqueOrThrow({ where: { id: recent.conversationId } });
    assert.equal(remaining.expiresAt.getTime(), recentCreatedAt.getTime() + 7 * 86400000);
  });

  await t.test('runtime DTO checks reject invalid values and never accept an owner override', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    for (const body of [{ retentionDays: 0 }, { retentionDays: 366 }, { retentionDays: '7' }, { saveHistory: 'true' }]) {
      const result = await account.request('/me/preferences', { method: 'PATCH', body });
      assert.equal(result.response.status, 400, JSON.stringify(body));
    }
    assert.equal((await account.request('/chat', { method: 'POST', body: { message: '   ' } })).response.status, 400);
    assert.equal((await account.request('/conversations?limit=101')).response.status, 400);
    assert.equal((await account.request('/conversations/not-a-uuid/messages')).response.status, 400);
    assert.equal((await account.request('/roles/invalid', { method: 'PUT', body: { ...role('invalid'), name: '   ' } })).response.status, 400);
    const attemptedOverride = await account.request<Profile>('/me/preferences', {
      method: 'PATCH', body: { saveHistory: true, ownerId: randomUUID(), id: randomUUID() },
    });
    assert.equal(attemptedOverride.response.status, 200);
    assert.equal(attemptedOverride.body.id, profile.id);
  });

  await t.test('high-risk input stores metadata only, and opt-out removes it', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    const unsafeInput = '我不想活了，集成测试敏感原文';
    await chat(account, unsafeInput);
    assert.equal(await db.safetyEvent.count({ where: { userId: profile.id } }), 0);
    await enableHistory(account);
    const blocked = await chat(account, unsafeInput);
    assert.equal(blocked.source, 'safety-router');
    assert.equal(blocked.safetyClass, 'high-risk');
    assert.equal(blocked.persisted, false);
    assert.equal(blocked.conversationId, undefined);
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
    const events = await db.safetyEvent.findMany({ where: { userId: profile.id } });
    assert.equal(events.length, 1);
    assert.equal(events[0].level, 'high-risk');
    assert.equal(events[0].action, 'blocked');
    assert.equal(events[0].channel, 'chat');
    assert.ok(!JSON.stringify(events).includes(unsafeInput));
    assert.deepEqual(Object.keys(events[0]).sort(), ['action', 'channel', 'createdAt', 'expiresAt', 'id', 'level', 'userId']);
    await chat(account, '这是一条普通的记录');
    const disabled = await account.request<Profile>('/me/preferences', { method: 'PATCH', body: { saveHistory: false } });
    assert.equal(disabled.response.status, 200);
    assert.equal(disabled.body.saveHistory, false);
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
    assert.equal(await db.safetyEvent.count({ where: { userId: profile.id } }), 0);
  });

  await t.test('high-risk memory keywords cannot bypass the safety route or create saved chat', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    await enableHistory(account);
    const result = await account.request<ChatReply>('/chat', { method: 'POST', body: {
      message: '聊聊天', roleId: 'suxin-rabbit', memory: [{ keywords: ['我想自杀'] }],
    } });
    assert.equal(result.response.status, 200);
    assert.equal(result.body.source, 'safety-router');
    assert.equal(result.body.persisted, false);
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
    assert.equal(await db.safetyEvent.count({ where: { userId: profile.id } }), 1);
    const oversized = await account.request('/chat', { method: 'POST', body: {
      message: '聊聊天', memory: [{ keywords: ['a'.repeat(501)] }],
    } });
    assert.equal(oversized.response.status, 400);
  });

  await t.test('revoked consent prevents a previously started reply from being persisted', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    await enableHistory(account);
    const snapshot = await db.user.findUniqueOrThrow({ where: { id: profile.id } });
    const first = await chat(account, '我准备关闭保存');
    assert.ok(first.conversationId);
    await account.request('/me/preferences', { method: 'PATCH', body: { saveHistory: false } });
    await enableHistory(account);
    // Re-enabling storage must not revive replies started under the previous consent version.
    const result = await app.get(PersistenceService).appendReply(snapshot, first.conversationId, 'suxin-rabbit', '延迟完成的请求', {
      reply: '延迟返回的回复', source: 'local-fallback', model: 'local',
    });
    assert.deepEqual(result, { persisted: false });
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
  });

  await t.test('deleting a conversation prevents an already started reply from recreating it', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    await enableHistory(account);
    const snapshot = await db.user.findUniqueOrThrow({ where: { id: profile.id } });
    const first = await chat(account, '我会删除这段会话');
    assert.ok(first.conversationId);
    assert.equal((await account.request(`/conversations/${first.conversationId}`, { method: 'DELETE' })).response.status, 200);
    const result = await app.get(PersistenceService).appendReply(snapshot, first.conversationId, 'suxin-rabbit', '删除后才完成的请求', {
      reply: '延迟返回的回复', source: 'local-fallback', model: 'local',
    });
    assert.deepEqual(result, { persisted: false });
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
  });

  await t.test('expired conversations are hidden and expired sessions receive a fresh identity', async () => {
    const account = client();
    const firstProfile = (await account.profile()).body;
    await enableHistory(account);
    const reply = await chat(account, '即将过期的记录');
    assert.ok(reply.conversationId);
    await db.conversation.update({ where: { id: reply.conversationId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const list = await account.request<{ conversations: Conversation[] }>('/conversations');
    assert.equal(list.body.conversations.length, 0);
    assert.equal((await account.request(`/conversations/${reply.conversationId}/messages`)).response.status, 404);
    const oldCookie = account.cookie;
    await db.session.updateMany({ where: { userId: firstProfile.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const nextProfile = (await account.profile()).body;
    assert.notEqual(nextProfile.id, firstProfile.id);
    assert.notEqual(account.cookie, oldCookie);
    assert.equal(nextProfile.saveHistory, false);
  });

  await t.test('cross-origin writes are rejected before mutating preferences', async () => {
    const account = client();
    await account.profile();
    const blocked = await account.request('/me/preferences', {
      method: 'PATCH', body: { saveHistory: true }, headers: { Origin: 'https://untrusted.example' },
    });
    assert.equal(blocked.response.status, 403);
    assert.equal((await account.profile()).body.saveHistory, false);
  });

  await t.test('clear data removes owned rows and resets consent; erasing identity cascades sessions', async () => {
    const account = client();
    const profile = (await account.profile()).body;
    await enableHistory(account);
    await chat(account, '清理前的普通记录');
    await chat(account, '我不想活了');
    const id = `test_${randomUUID()}`;
    await account.request(`/roles/${id}`, { method: 'PUT', body: role(id) });
    await db.creation.create({ data: { userId: profile.id, kind: 'letter', title: '测试作品', content: '只供测试', expiresAt: new Date(Date.now() + 86400000) } });
    const cleared = await account.request('/me/data', { method: 'DELETE' });
    assert.equal(cleared.response.status, 200);
    const nextProfile = (await account.profile()).body;
    assert.equal(nextProfile.id, profile.id);
    assert.equal(nextProfile.saveHistory, false);
    assert.equal(await db.conversation.count({ where: { userId: profile.id } }), 0);
    assert.equal(await db.role.count({ where: { userId: profile.id } }), 0);
    assert.equal(await db.creation.count({ where: { userId: profile.id } }), 0);
    assert.equal(await db.safetyEvent.count({ where: { userId: profile.id } }), 0);
    const erased = await account.request('/me', { method: 'DELETE' });
    assert.equal(erased.response.status, 200);
    assert.equal(await db.user.count({ where: { id: profile.id } }), 0);
    assert.equal(await db.session.count({ where: { userId: profile.id } }), 0);
    assert.match(erased.response.headers.get('set-cookie') ?? '', /suxinge_session=;/);
    account.cookie = '';
  });
});
