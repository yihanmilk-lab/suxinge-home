import { createApplication } from './application.js';
import { getProviderHealth } from './replyChain.js';
import { DatabaseService } from './database/database.service.js';
import { purgeExpired } from './database/purge.js';

async function bootstrap() {
  const app = await createApplication();
  const port = Number(process.env.API_PORT || process.env.PORT || 5190);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('API_PORT 必须是有效端口');
  await app.listen(port, '127.0.0.1');
  const database = app.get(DatabaseService);
  const cleanup = async () => {
    if (database.ready) await purgeExpired(database.require()).catch((error: unknown) => {
      const reason = error instanceof Error ? error.name : 'Error';
      console.warn(`过期记录清理暂未完成，下次运行将重试（${reason}）`);
    });
  };
  await cleanup();
  const timer = setInterval(() => void cleanup(), 60 * 60 * 1000);
  timer.unref();
  const health = getProviderHealth();
  console.log(`素心阁 NestJS 后端已启动 → http://127.0.0.1:${port}`);
  console.log(`  当前 provider：${health.selected}；降级链：${health.chain.join(' → ')}`);
}

void bootstrap().catch((error: unknown) => {
  const detail = error instanceof Error
    ? `${error.name}: ${error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://***')}`
    : 'unknown error';
  console.error(`后端启动失败，请检查端口和数据库配置（${detail}）`);
  process.exitCode = 1;
});
