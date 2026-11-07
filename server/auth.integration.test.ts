import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import type { NestExpressApplication } from '@nestjs/platform-express';

type Profile = {
  id: string; authenticated: boolean; username: string | null;
  saveHistory: boolean; retentionDays: number; expiresAt: string | null;
};
type ChatReply = { reply: string; persisted: boolean; conversationId?: string };
type Message = { from: string; text: string };
type Role = {
  id: string; name: string; description: string; traits: string[];
  speakingStyle: string; responseStyle: string; salutation: string; custom: boolean;
};
type RequestOptions = {
  method?: string; body?: unknown; headers?: Record<string, string>; rawBody?: string;
};

test('PostgreSQL account registration and login', {
  skip: process.env.DATABASE_URL ? false : 'DATABASE_URL is unset; run the migrated local account integration suite',
  timeout: 180000,
}, async t => {
  const previousProvider = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'local';
  const { createApplication } = await import('./application.js');
  const { DatabaseService } = await import('./database/database.service.js');
  const { PersistenceService } = await import('./persistence/persistence.service.js');
  const { purgeExpired } = await import('./database/purge.js');
  const app: NestExpressApplication = await createApplication({ logger: false, staticAssets: false });
  await app.listen(0, '127.0.0.1');
  const baseUrl = await app.getUrl();
  const createdUserIds = new Set<string>();
  const accountKeys = new Set<string>();
  const ipKey = createHash('sha256').update('ip:127.0.0.1').digest('hex');
  const db = app.get(DatabaseService).require();
  const previousIpBucket = await db.authThrottle.findUnique({ where: { key: ipKey } });

  class Client {
    constructor(public cookie = '') {}

    async request<T = Record<string, unknown>>(path: string, options: RequestOptions = {}) {
      const headers: Record<string, string> = { ...options.headers };
      if (this.cookie) headers.Cookie = this.cookie;
      if (options.body !== undefined) headers['Content-Type'] = 'application/json';
      if ((path === '/auth/register' || path === '/auth/login') && options.body && typeof options.body === 'object') {
        const username = Reflect.get(options.body, 'username');
        if (typeof username === 'string') accountKeys.add(createHash('sha256').update(`account:${username.trim().toLowerCase()}`).digest('hex'));
      }
      const response = await fetch(`${baseUrl}/api${path}`, {
        method: options.method ?? 'GET', headers,
        body: options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      });
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) this.cookie = setCookie.split(';', 1)[0];
      const body = await response.json() as T;
      return { response, body };
    }

    async profile() {
      const result = await this.request<Profile>('/auth/me');
      assert.equal(result.response.status, 200, JSON.stringify(result.body));
      createdUserIds.add(result.body.id);
      return result;
    }
  }

  const role = (id: string): Role => ({
    id, name: '账号集成测试角色', description: '合成测试资料，不是真实用户', traits: ['温柔'],
    speakingStyle: '自然简短', responseStyle: '倾听', salutation: '朋友', custom: true,
  });
  const credentials = () => ({ username: `acct_${randomUUID().replaceAll('-', '').slice(0, 20)}`, password: `  Test-${randomUUID()}  ` });
  const owner = new Client();
  const firstCredentials = credentials();
  let ownerId = '';
  let conversationId = '';
  let roleId = '';
  let firstReply = '';
  let secondDevice: Client;

  t.after(async () => {
    try {
      // Only synthetic IDs and random account buckets created by this suite are removed.
      await db.user.deleteMany({ where: { id: { in: [...createdUserIds] } } });
      await db.authThrottle.deleteMany({ where: { key: { in: [...accountKeys, ipKey] } } });
      if (previousIpBucket) await db.authThrottle.create({ data: previousIpBucket });
    } finally {
      await app.close();
      if (previousProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = previousProvider;
    }
  });

  // Account tests run in isolation; preserve any pre-existing local loopback counter afterwards.
  await db.authThrottle.deleteMany({ where: { key: ipKey } });

  await t.test('anonymous profile stays private and history remains explicit opt-in', async () => {
    const { response, body } = await owner.profile();
    ownerId = body.id;
    assert.equal(body.authenticated, false);
    assert.equal(body.username, null);
    assert.equal(body.saveHistory, false);
    assert.equal(body.retentionDays, 30);
    assert.equal(typeof body.expiresAt, 'string');
    const cookie = response.headers.get('set-cookie') ?? '';
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\/api/i);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.ok(!JSON.stringify(body).includes('password'));
  });

  await t.test('registration upgrades the visitor, preserves records and rotates every existing visitor session', async () => {
    const preferences = await owner.request('/me/preferences', {
      method: 'PATCH', body: { saveHistory: true, retentionDays: 30 },
    });
    assert.equal(preferences.response.status, 200);
    roleId = `account_${randomUUID()}`;
    assert.equal((await owner.request(`/roles/${roleId}`, { method: 'PUT', body: role(roleId) })).response.status, 200);
    const chat = await owner.request<ChatReply>('/chat', {
      method: 'POST', body: { message: '账号升级前记录的一杯清茶', roleId: 'suxin-rabbit' },
    });
    assert.equal(chat.response.status, 200);
    assert.equal(chat.body.persisted, true);
    assert.ok(chat.body.conversationId);
    conversationId = chat.body.conversationId;
    firstReply = chat.body.reply;
    const before = await db.user.findUniqueOrThrow({ where: { id: ownerId } });
    const staleCookie = owner.cookie;
    const registered = await owner.request<Profile>('/auth/register', {
      method: 'POST', body: { ...firstCredentials, username: firstCredentials.username.toUpperCase() },
    });
    assert.equal(registered.response.status, 200, JSON.stringify(registered.body));
    assert.equal(registered.body.id, ownerId);
    assert.equal(registered.body.username, firstCredentials.username);
    assert.equal(registered.body.authenticated, true);
    assert.equal(registered.body.expiresAt, null);
    assert.equal(registered.body.saveHistory, true);
    assert.notEqual(owner.cookie, staleCookie);
    const current = await db.user.findUniqueOrThrow({ where: { id: ownerId } });
    assert.ok(current.historyVersion > before.historyVersion);
    assert.equal(current.expiresAt, null);
    assert.ok(current.passwordHash);
    assert.notEqual(current.passwordHash, firstCredentials.password);
    assert.ok(!current.passwordHash.includes(firstCredentials.password));
    assert.ok(current.passwordHash.length > 64);
    assert.ok(!JSON.stringify(registered.body).includes('Hash'));
    assert.ok(!JSON.stringify(registered.body).includes(firstCredentials.password));
    assert.equal(await db.session.count({ where: { userId: ownerId } }), 1);
    const stale = new Client(staleCookie);
    const staleProfile = (await stale.profile()).body;
    assert.notEqual(staleProfile.id, ownerId);
    assert.equal(staleProfile.authenticated, false);
    assert.equal((await stale.request(`/conversations/${conversationId}/messages`)).response.status, 404);
    const messages = await owner.request<{ messages: Message[] }>(`/conversations/${conversationId}/messages`);
    assert.deepEqual(messages.body.messages.map(message => message.text), ['账号升级前记录的一杯清茶', firstReply]);
    assert.equal(await db.role.count({ where: { userId: ownerId, key: roleId } }), 1);
  });

  await t.test('another device logs in case-insensitively and restores the same owned records without merging its visitor data', async () => {
    secondDevice = new Client();
    const visitorId = (await secondDevice.profile()).body.id;
    const visitorRoleId = `visitor_${randomUUID()}`;
    assert.equal((await secondDevice.request(`/roles/${visitorRoleId}`, { method: 'PUT', body: role(visitorRoleId) })).response.status, 200);
    const visitorCookie = secondDevice.cookie;
    const login = await secondDevice.request<Profile>('/auth/login', {
      method: 'POST', body: { ...firstCredentials, username: ` ${firstCredentials.username.toUpperCase()} ` },
    });
    assert.equal(login.response.status, 200, JSON.stringify(login.body));
    assert.equal(login.body.id, ownerId);
    assert.equal(login.body.authenticated, true);
    assert.equal(login.body.saveHistory, true);
    assert.notEqual(secondDevice.cookie, visitorCookie);
    assert.equal((await secondDevice.profile()).body.id, ownerId);
    const messages = await secondDevice.request<{ messages: Message[] }>(`/conversations/${conversationId}/messages`);
    assert.equal(messages.response.status, 200);
    assert.deepEqual(messages.body.messages.map(message => message.text), ['账号升级前记录的一杯清茶', firstReply]);
    const roles = await secondDevice.request<{ roles: Role[] }>('/roles');
    assert.equal(roles.body.roles.some(item => item.id === roleId), true);
    assert.equal(roles.body.roles.some(item => item.id === visitorRoleId), false);
    assert.equal(await db.role.count({ where: { userId: visitorId, key: visitorRoleId } }), 1);
    assert.equal(await db.role.count({ where: { userId: ownerId, key: visitorRoleId } }), 0);
    const renewed = await db.session.findFirstOrThrow({ where: { userId: ownerId }, orderBy: { createdAt: 'desc' } });
    assert.ok(Math.abs(renewed.expiresAt.getTime() - Date.now() - 30 * 86400000) < 10000);
  });

  await t.test('duplicate usernames are normalized and invalid credentials are rejected at the HTTP boundary', async () => {
    const duplicate = new Client();
    await duplicate.profile();
    const conflict = await duplicate.request('/auth/register', {
      method: 'POST', body: { ...firstCredentials, username: firstCredentials.username.toUpperCase() },
    });
    assert.equal(conflict.response.status, 409);
    const invalid = [
      { username: 'ab', password: firstCredentials.password },
      { username: 'a'.repeat(33), password: firstCredentials.password },
      { username: '用户名', password: firstCredentials.password },
      { username: 'bad-name', password: firstCredentials.password },
      { username: 'normal_test', password: 'short' },
      { username: 'normal_test', password: 'a'.repeat(129) },
      { username: 'normal_test', password: ' '.repeat(12) },
      { username: 'normal_test', password: 123456789012 },
    ];
    for (const path of ['/auth/register', '/auth/login']) {
      for (const body of invalid) {
        const result = await duplicate.request(path, { method: 'POST', body });
        assert.equal(result.response.status, 400, `${path}: ${JSON.stringify(body.username)}`);
      }
    }
    assert.equal((await duplicate.profile()).body.authenticated, false);
  });

  await t.test('failed login is non-enumerating, preserves the current session and treats password whitespace as significant', async () => {
    const cookie = owner.cookie;
    const wrong = await owner.request<{ error: string }>('/auth/login', {
      method: 'POST', body: { username: firstCredentials.username, password: firstCredentials.password.trim() },
    });
    const absentUsername = credentials().username;
    const absent = await owner.request<{ error: string }>('/auth/login', {
      method: 'POST', body: { username: absentUsername, password: firstCredentials.password },
    });
    assert.equal(wrong.response.status, 401);
    assert.equal(absent.response.status, 401);
    assert.equal(wrong.body.error, '用户名或密码错误');
    assert.equal(absent.body.error, wrong.body.error);
    assert.equal(owner.cookie, cookie);
    assert.equal((await owner.profile()).body.id, ownerId);
    assert.ok(!JSON.stringify(wrong.body).includes(firstCredentials.password));
  });

  await t.test('separate registered accounts cannot read, append to or delete each other\'s conversations', async () => {
    const stranger = new Client();
    const strangerId = (await stranger.profile()).body.id;
    const strangerCredentials = credentials();
    const registration = await stranger.request<Profile>('/auth/register', { method: 'POST', body: strangerCredentials });
    assert.equal(registration.response.status, 200);
    assert.equal(registration.body.id, strangerId);
    await stranger.request('/me/preferences', { method: 'PATCH', body: { saveHistory: true } });
    assert.equal((await stranger.request(`/conversations/${conversationId}/messages`)).response.status, 404);
    assert.equal((await stranger.request(`/conversations/${conversationId}`, { method: 'DELETE' })).response.status, 404);
    assert.equal((await stranger.request('/chat', {
      method: 'POST', body: { message: '尝试接续其他账号', conversationId, roleId: 'suxin-rabbit' },
    })).response.status, 404);
    assert.equal((await stranger.request(`/roles/${roleId}`, { method: 'DELETE' })).response.status, 404);
    assert.equal(await db.message.count({ where: { conversationId } }), 2);
  });

  await t.test('registered identities survive visitor cleanup while expired synthetic visitors are removed', async () => {
    const visitor = new Client();
    const expiredId = (await visitor.profile()).body.id;
    await db.user.update({ where: { id: expiredId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await purgeExpired(db);
    assert.equal(await db.user.count({ where: { id: expiredId } }), 0);
    const persisted = await db.user.findUniqueOrThrow({ where: { id: ownerId } });
    assert.equal(persisted.expiresAt, null);
    assert.equal(persisted.username, firstCredentials.username);
    assert.equal(await db.role.count({ where: { userId: ownerId, key: roleId } }), 1);
    assert.equal(await db.message.count({ where: { conversationId } }), 2);
  });

  await t.test('cross-origin and non-JSON authentication writes fail without changing the current account', async () => {
    const cookie = owner.cookie;
    const before = await db.session.count({ where: { userId: ownerId } });
    for (const path of ['/auth/register', '/auth/login', '/auth/logout']) {
      const forged = await owner.request(path, {
        method: 'POST', body: firstCredentials, headers: { Origin: 'https://untrusted.example' },
      });
      assert.equal(forged.response.status, 403);
      const form = await owner.request(path, {
        method: 'POST', rawBody: 'username=synthetic&password=not-real-password',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      assert.equal(form.response.status, 403);
    }
    assert.equal(owner.cookie, cookie);
    assert.equal(await db.session.count({ where: { userId: ownerId } }), before);
    assert.equal((await owner.profile()).body.id, ownerId);
  });

  await t.test('logout revokes only the current device, retains account data and permits later login', async () => {
    const staleCookie = owner.cookie;
    const staleHash = createHash('sha256').update(staleCookie.slice('suxinge_session='.length)).digest('hex');
    const previousSession = await db.session.findUniqueOrThrow({ where: { tokenHash: staleHash } });
    const staleViewer = { ...await db.user.findUniqueOrThrow({ where: { id: ownerId } }), sessionId: previousSession.id };
    const logout = await owner.request<{ ok: boolean }>('/auth/logout', { method: 'POST', body: {} });
    assert.equal(logout.response.status, 200);
    assert.equal(logout.body.ok, true);
    assert.match(logout.response.headers.get('set-cookie') ?? '', /suxinge_session=;/);
    const stale = new Client(staleCookie);
    assert.equal((await stale.profile()).body.authenticated, false);
    assert.equal((await stale.request(`/conversations/${conversationId}/messages`)).response.status, 404);
    assert.equal((await secondDevice.profile()).body.id, ownerId);
    assert.equal((await secondDevice.request(`/conversations/${conversationId}/messages`)).response.status, 200);
    assert.equal(await db.user.count({ where: { id: ownerId } }), 1);
    await assert.rejects(() => app.get(PersistenceService).appendReply(staleViewer, conversationId, 'suxin-rabbit', '注销前开始、注销后返回', {
      reply: '迟到的合成回复', source: 'local-fallback', model: 'local',
    }), /当前会话已退出/);
    assert.equal(await db.message.count({ where: { conversationId } }), 2);
    const restored = await owner.request<Profile>('/auth/login', { method: 'POST', body: firstCredentials });
    assert.equal(restored.response.status, 200);
    assert.equal(restored.body.id, ownerId);
    assert.equal(restored.body.saveHistory, true);
    assert.equal((await owner.request(`/conversations/${conversationId}/messages`)).response.status, 200);
  });

  await t.test('an expired registered session loses access but the account and another active device remain intact', async () => {
    const expiredHash = createHash('sha256').update(secondDevice.cookie.slice('suxinge_session='.length)).digest('hex');
    await db.session.update({ where: { tokenHash: expiredHash }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredProfile = (await secondDevice.profile()).body;
    assert.equal(expiredProfile.authenticated, false);
    assert.notEqual(expiredProfile.id, ownerId);
    assert.equal((await secondDevice.request(`/conversations/${conversationId}/messages`)).response.status, 404);
    assert.equal((await owner.profile()).body.id, ownerId);
    assert.equal(await db.user.count({ where: { id: ownerId, expiresAt: null } }), 1);
    const restored = await secondDevice.request<Profile>('/auth/login', { method: 'POST', body: firstCredentials });
    assert.equal(restored.response.status, 200);
    assert.equal(restored.body.id, ownerId);
    assert.equal((await secondDevice.request(`/conversations/${conversationId}/messages`)).response.status, 200);
  });

  await t.test('account throttling survives a new application instance and returns 429 after ten attempts', async () => {
    const throttled = new Client();
    const attempts = credentials();
    for (let count = 0; count < 10; count += 1) {
      const rejected = await throttled.request('/auth/login', { method: 'POST', body: attempts });
      assert.equal(rejected.response.status, 401, `attempt ${count + 1}`);
    }
    const bucketKey = createHash('sha256').update(`account:${attempts.username}`).digest('hex');
    const bucket = await db.authThrottle.findUniqueOrThrow({ where: { key: bucketKey } });
    assert.equal(bucket.attempts, 10);
    assert.ok(bucket.expiresAt.getTime() > Date.now());
    const isolatedApp = await createApplication({ logger: false, staticAssets: false });
    try {
      await isolatedApp.listen(0, '127.0.0.1');
      const response = await fetch(`${await isolatedApp.getUrl()}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(attempts),
      });
      assert.equal(response.status, 429);
      const body = await response.json() as Record<string, unknown>;
      assert.ok(!JSON.stringify(body).includes(attempts.password));
      assert.ok(!JSON.stringify(body).includes(attempts.username));
      assert.equal(await db.user.count({ where: { username: attempts.username } }), 0);
    } finally {
      await isolatedApp.close();
    }
  });
});
