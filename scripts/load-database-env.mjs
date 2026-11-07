import { loadLocalEnv } from '../server/env.js';

loadLocalEnv({ fileName: '.env.database.local' });
if (!process.env.DATABASE_URL) throw new Error('请先运行 npm run db:setup 或设置专用测试 DATABASE_URL');
