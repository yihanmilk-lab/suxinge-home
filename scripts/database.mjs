import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { access, lstat, mkdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { loadLocalEnv } from '../server/env.js';

const execute = promisify(execFile);
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ENV_FILE = path.join(ROOT, '.env.database.local');
const LOCAL_DIR = path.join(ROOT, '.local');
const DATA_DIR = path.join(LOCAL_DIR, 'postgres');
const LOG_FILE = path.join(LOCAL_DIR, 'postgres.log');
const HOST = '127.0.0.1';
const PORT = 55432;
const COMMANDS = new Set(['setup', 'start', 'stop', 'status']);

class LocalDatabaseError extends Error {}

async function exists(file) {
  try { await access(file); return true; } catch { return false; }
}

function isWithin(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

async function checkLocalPaths() {
  const root = await realpath(ROOT);
  // Reject an existing junction/symlink that would redirect managed files outside this project.
  for (const target of [LOCAL_DIR, DATA_DIR, LOG_FILE, ENV_FILE]) {
    const entry = await lstat(target).catch(error => {
      if (error?.code === 'ENOENT') return undefined;
      throw error;
    });
    if (entry && (entry.isSymbolicLink() || !isWithin(root, await realpath(target)))) {
      throw new LocalDatabaseError('本地数据库路径存在符号链接或指向项目外部，已停止操作。请检查 .local 和环境文件。');
    }
  }
  return root;
}

async function configuration(command) {
  if (!await exists(ENV_FILE)) {
    if (command !== 'setup') throw new LocalDatabaseError('缺少 .env.database.local，请先运行 npm run db:setup。');
    if (await exists(path.join(DATA_DIR, 'PG_VERSION'))) {
      throw new LocalDatabaseError('已有数据库，但连接配置丢失。请恢复原 .env.database.local；不会重置已有密码或数据。');
    }
    const password = randomBytes(32).toString('hex');
    const content = [
      '# 本机开发专用；包含随机密码，请勿提交或分享。',
      'POSTGRES_USER=suxinge',
      `POSTGRES_PASSWORD=${password}`,
      'POSTGRES_DB=suxinge',
      `DATABASE_URL=postgresql://suxinge:${password}@${HOST}:${PORT}/suxinge?schema=public`,
      '',
    ].join('\n');
    try {
      await writeFile(ENV_FILE, content, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
      console.log('已生成 .env.database.local（密码不显示）。');
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }
  }
  // This helper manages only the local file, never a possibly remote system DATABASE_URL.
  const env = {};
  loadLocalEnv({ cwd: ROOT, env, fileName: '.env.database.local' });
  const { POSTGRES_USER: user, POSTGRES_PASSWORD: password, POSTGRES_DB: database } = env;
  if (!/^[a-z_][a-z0-9_]{0,62}$/i.test(user || '') || !/^[a-z_][a-z0-9_]{0,62}$/i.test(database || '') || !password) {
    throw new LocalDatabaseError('本地数据库配置不完整，用户名和数据库名只能包含字母、数字及下划线。');
  }
  let url;
  try { url = new URL(env.DATABASE_URL); } catch { throw new LocalDatabaseError('DATABASE_URL 格式无效，请检查本地环境文件。'); }
  if (!['postgresql:', 'postgres:'].includes(url.protocol)
    || url.hostname !== HOST || url.port !== String(PORT)
    || decodeURIComponent(url.username) !== user || decodeURIComponent(url.password) !== password
    || decodeURIComponent(url.pathname.slice(1)) !== database) {
    throw new LocalDatabaseError('便携脚本只管理 127.0.0.1:55432；DATABASE_URL 与本地凭据必须一致。远程数据库请直接使用迁移命令。');
  }
  return { user, password, database };
}

async function binaries() {
  const platform = process.platform === 'win32' ? 'windows' : process.platform;
  const packageName = `@embedded-postgres/${platform}-${process.arch}`;
  try {
    const require = createRequire(import.meta.resolve('embedded-postgres'));
    const binaryPackage = await import(pathToFileURL(require.resolve(packageName)).href);
    await Promise.all([access(binaryPackage.pg_ctl), access(binaryPackage.postgres), access(binaryPackage.initdb)]);
    return binaryPackage;
  } catch {
    throw new LocalDatabaseError('找不到当前平台的 PostgreSQL 原生程序。请先完成 npm install，并允许 embedded-postgres 的安装脚本。');
  }
}

async function pgctl(binary, args) {
  try {
    const result = await execute(binary, args, { cwd: ROOT, windowsHide: true, encoding: 'utf8', timeout: 35000, maxBuffer: 512 * 1024 });
    return { code: 0, ...result };
  } catch (error) {
    return { code: typeof error?.code === 'number' ? error.code : -1 };
  }
}

async function clusterRunning(binary) {
  const result = await pgctl(binary, ['status', '-D', DATA_DIR]);
  if (result.code === 0) return true;
  if (result.code === 3) return false;
  throw new LocalDatabaseError('无法确认本地数据库进程状态；请检查 .local/postgres 和 PostgreSQL 原生程序。');
}

async function portOccupied() {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: HOST, port: PORT });
    let done = false;
    const finish = result => { if (done) return; done = true; socket.destroy(); resolve(result); };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(1000, () => finish(true));
  });
}

async function administrator(config) {
  const pg = await import('pg');
  const Client = pg.Client ?? pg.default.Client;
  const client = new Client({ host: HOST, port: PORT, user: config.user, password: config.password, database: 'postgres', connectionTimeoutMillis: 15000, query_timeout: 120000 });
  try {
    await client.connect();
    const { rows } = await client.query('SHOW data_directory');
    const actual = await realpath(rows[0].data_directory);
    const expected = await realpath(DATA_DIR);
    if (path.relative(expected, actual) !== '') throw new LocalDatabaseError('当前端口属于其他数据库，已拒绝管理该进程。');
    return client;
  } catch (error) {
    await client.end().catch(() => undefined);
    if (error instanceof LocalDatabaseError) throw error;
    throw new LocalDatabaseError('无法验证本地数据库身份或凭据。请检查原环境文件与 .local/postgres.log；不会终止不明进程。');
  }
}

async function ensureDatabase(config) {
  // A new Windows cluster may need one cold connection before catalog pages are cached.
  let client;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try { client = await administrator(config); break; }
    catch (error) { if (attempt === 1) throw error; }
  }
  if (!client) throw new LocalDatabaseError('本地数据库连接未就绪。');
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [config.database]);
    if (!existing.rowCount) {
      // The identifier is restricted above; escape again before interpolating PostgreSQL identifiers.
      const identifier = `"${config.database.replaceAll('"', '""')}"`;
      try { await client.query(`CREATE DATABASE ${identifier}`); } catch (error) { if (error?.code !== '42P04') throw error; }
    }
  } finally {
    await client.end();
  }
}

async function start(config, binary) {
  if (await clusterRunning(binary.pg_ctl)) {
    await ensureDatabase(config);
    console.log(`本地 PostgreSQL 已在 ${HOST}:${PORT} 运行。`);
    return;
  }
  if (await portOccupied()) throw new LocalDatabaseError('127.0.0.1:55432 已被其他进程占用，未启动或终止任何进程。');
  // All options are constants: pg_ctl handles the daemon's lifetime; no shell or system service is used.
  const options = `-h ${HOST} -p ${PORT} -c log_statement=none -c log_min_error_statement=panic -c log_parameter_max_length=0 -c log_parameter_max_length_on_error=0`;
  const result = await pgctl(binary.pg_ctl, ['start', '-D', DATA_DIR, '-l', LOG_FILE, '-o', options, '-w', '-t', '30']);
  if (result.code !== 0) throw new LocalDatabaseError('数据库启动未确认成功。请查看 .local/postgres.log；不会重置数据或强制结束进程。');
  await ensureDatabase(config);
  console.log(`本地 PostgreSQL 已启动：${HOST}:${PORT}。关闭此终端不会停止数据库。`);
}

async function main() {
  const command = process.argv[2];
  if (!COMMANDS.has(command)) throw new LocalDatabaseError('用法：node scripts/database.mjs setup|start|stop|status');
  await checkLocalPaths();
  if (command === 'status' && !await exists(path.join(DATA_DIR, 'PG_VERSION'))) {
    console.log('本地 PostgreSQL 尚未初始化。');
    return;
  }
  const config = await configuration(command);
  const binary = await binaries();
  if (command === 'setup') {
    await mkdir(LOCAL_DIR, { recursive: true });
    await checkLocalPaths();
    if (!await exists(path.join(DATA_DIR, 'PG_VERSION'))) {
      // Use initdb directly: the wrapper's exit hook can override an initialization error's exit status.
      const passwordFile = path.join(LOCAL_DIR, `init-password-${randomBytes(12).toString('hex')}`);
      await writeFile(passwordFile, `${config.password}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
      console.log('正在初始化本地 PostgreSQL，首次运行可能需要数分钟……');
      try {
        await execute(binary.initdb, [`--pgdata=${DATA_DIR}`, '--auth=scram-sha-256', `--username=${config.user}`,
          `--pwfile=${passwordFile}`, '--encoding=UTF8', '--locale=C', '--lc-messages=C'],
          { cwd: ROOT, windowsHide: true, timeout: 300000, maxBuffer: 512 * 1024 });
      } catch { throw new LocalDatabaseError('数据库初始化失败。已保留现有文件，请检查原生程序和 .local/postgres；不会自动删除重试。'); }
      finally { await unlink(passwordFile).catch(() => undefined); }
      console.log('已初始化本地 PostgreSQL 数据目录。');
    }
  }
  if (!await exists(path.join(DATA_DIR, 'PG_VERSION'))) throw new LocalDatabaseError('数据库尚未初始化，请先运行 npm run db:setup。');
  const version = (await readFile(path.join(DATA_DIR, 'PG_VERSION'), 'utf8')).trim();
  if (version !== '18') throw new LocalDatabaseError('已有数据目录的 PostgreSQL 主版本不是 18，已停止操作。请先制定升级或迁移方案。');
  if (command === 'setup' || command === 'start') return start(config, binary);
  const running = await clusterRunning(binary.pg_ctl);
  if (!running) { console.log('本地 PostgreSQL 已停止，数据文件保留。'); return; }
  const client = await administrator(config);
  await client.end();
  if (command === 'status') { console.log(`本地 PostgreSQL 正在运行：${HOST}:${PORT}。`); return; }
  const result = await pgctl(binary.pg_ctl, ['stop', '-D', DATA_DIR, '-m', 'fast', '-w', '-t', '30']);
  if (result.code !== 0) throw new LocalDatabaseError('数据库停止未确认完成，请检查 .local/postgres.log。未执行强制终止或删除。');
  console.log('本地 PostgreSQL 已安全停止，数据文件保留。');
}

main().catch(error => {
  console.error(error instanceof LocalDatabaseError ? error.message : '本地数据库操作失败，请检查配置和安装状态。未输出凭据或内部错误。');
  process.exitCode = 1;
});
