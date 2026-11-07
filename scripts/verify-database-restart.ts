import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApplication } from '../server/application.js';

const url = new URL(process.env.DATABASE_URL || 'postgresql://invalid');
if (url.hostname !== '127.0.0.1' || url.port !== '55432') throw new Error('重启验证仅支持本项目本地 PostgreSQL');
const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const manager = fileURLToPath(new URL('./database.mjs', import.meta.url));
let app: NestExpressApplication | undefined;
let base = '';
let cookie = '';
let stopped = false;
const previousProvider = process.env.AI_PROVIDER;
process.env.AI_PROVIDER = 'local';

async function open() {
  app = await createApplication({ logger: false, staticAssets: false });
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
}

async function request(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${base}/api${path}`, { method,
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const credential = response.headers.get('set-cookie');
  if (credential) cookie = credential.split(';')[0];
  assert.equal(response.status, 200);
  return response.json() as Promise<Record<string, unknown>>;
}

try {
  await open();
  const before = await request('/me');
  const id = `restart-${randomUUID()}`;
  await request(`/roles/${id}`, 'PUT', { name: '重启验证', description: '只用于数据库重启验证', traits: ['测试'],
    speakingStyle: '简短', responseStyle: '倾听', salutation: '朋友' });
  const username = `restart_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const registered = await request('/auth/register', 'POST', { username, password: randomUUID() });
  assert.equal(registered.id, before.id);
  assert.equal(registered.authenticated, true);
  await request('/me/preferences', 'PATCH', { saveHistory: true });
  const message = '数据库重启验证：一杯温茶';
  const reply = await request('/chat', 'POST', { message, roleId: id });
  assert.equal(reply.persisted, true);
  assert.equal(reply.source, 'local-fallback');
  assert.equal(typeof reply.conversationId, 'string');
  await app?.close();
  app = undefined;
  await run(process.execPath, [manager, 'stop'], { cwd: root, windowsHide: true, timeout: 45000 });
  stopped = true;
  await run(process.execPath, [manager, 'start'], { cwd: root, windowsHide: true, timeout: 60000 });
  stopped = false;
  await open();
  const after = await request('/me');
  assert.equal(after.id, before.id);
  assert.equal(after.username, username);
  assert.equal(after.authenticated, true);
  const result = await request('/roles');
  assert.ok(Array.isArray(result.roles) && result.roles.some((role: unknown) =>
    role && typeof role === 'object' && 'id' in role && role.id === id));
  const saved = await request(`/conversations/${reply.conversationId}/messages`);
  assert.ok(Array.isArray(saved.messages));
  assert.equal(saved.messages.length, 2);
  assert.equal(saved.messages[0].text, message);
  assert.equal(saved.messages[1].text, reply.reply);
  console.log('数据库停止并重启后：注册账号、保存角色及聊天消息均保留，验证通过。');
} finally {
  try {
    if (stopped) await run(process.execPath, [manager, 'start'], { cwd: root, windowsHide: true, timeout: 60000 });
    // A failed stop check can happen after closing the first app. Reopen solely to
    // remove our fixture instead of leaving a permanent synthetic account behind.
    if (!app && cookie) await open();
    if (app) {
      try { if (cookie) await request('/me', 'DELETE'); }
      finally { await app.close(); }
    }
  } finally {
    if (previousProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previousProvider;
  }
}
