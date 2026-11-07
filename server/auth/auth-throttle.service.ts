import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';

@Injectable()
export class AuthThrottleService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async consume(ip: string, username: string) {
    const db = this.database.require();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);
    const buckets = [{ value: `ip:${ip}`, limit: 60 }, { value: `account:${username}`, limit: 10 }];
    // Atomic upserts survive process restarts and count concurrent attempts correctly.
    for (const bucket of buckets) {
      const key = createHash('sha256').update(bucket.value).digest('hex');
      const [result] = await db.$queryRaw<{ attempts: number }[]>`
        INSERT INTO auth_throttles (key, attempts, "expiresAt") VALUES (${key}, 1, ${expiresAt})
        ON CONFLICT (key) DO UPDATE SET
          attempts = CASE WHEN auth_throttles."expiresAt" <= ${now} THEN 1 ELSE auth_throttles.attempts + 1 END,
          "expiresAt" = CASE WHEN auth_throttles."expiresAt" <= ${now} THEN ${expiresAt} ELSE auth_throttles."expiresAt" END
        RETURNING attempts`;
      if (result.attempts > bucket.limit) throw new HttpException('尝试次数过多，请 15 分钟后再试', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}
