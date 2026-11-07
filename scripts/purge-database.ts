import '../server/config/load-env.js';
import { DatabaseService } from '../server/database/database.service.js';
import { purgeExpired } from '../server/database/purge.js';

const database = new DatabaseService();
try {
  await database.onModuleInit();
  console.log(await purgeExpired(database.require()));
} finally { await database.onModuleDestroy(); }
