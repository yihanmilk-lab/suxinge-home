import { defineConfig } from 'prisma/config';
import { loadLocalEnv } from './server/env.js';

loadLocalEnv({ fileName: '.env.database.local' });
loadLocalEnv();
loadLocalEnv({ fileName: '.env' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  ...(process.env.DATABASE_URL ? { datasource: { url: process.env.DATABASE_URL } } : {}),
});
