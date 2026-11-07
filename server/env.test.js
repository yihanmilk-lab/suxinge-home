import assert from 'node:assert/strict';
import test from 'node:test';
import { loadLocalEnv } from './env.js';

test('loading a database-only config must not mask the later AI provider configuration', () => {
  const env = {};
  // The existing, committed example contains DB fields but no AI settings.
  loadLocalEnv({ env, fileName: '.env.database.example' });
  assert.equal(env.AI_PROVIDER, undefined);
  assert.equal(env.API_PORT, undefined);
  assert.ok(env.DATABASE_URL);
});
