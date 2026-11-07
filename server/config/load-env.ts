import { loadLocalEnv } from '../env.js';

loadLocalEnv({ fileName: '.env.database.local' });
loadLocalEnv();
loadLocalEnv({ fileName: '.env' });

process.env.AI_PROVIDER ??= 'deepseek';
process.env.API_PORT ??= '5190';
