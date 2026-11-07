import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const COST = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const PREFIX = 'scrypt$32768$8$3';
const DUMMY = `${PREFIX}$${'0'.repeat(32)}$${'0'.repeat(128)}`;

@Injectable()
export class PasswordService {
  private active = 0;

  private async derive(password: string, salt: Buffer): Promise<Buffer> {
    // Bound expensive work even when many distinct IPs reach one Node process.
    if (this.active >= 4) throw new HttpException('登录服务繁忙，请稍后再试', HttpStatus.TOO_MANY_REQUESTS);
    this.active += 1;
    try {
      return await new Promise<Buffer>((resolve, reject) => {
        scrypt(password, salt, 64, COST, (error, key) => error ? reject(error) : resolve(key));
      });
    } finally { this.active -= 1; }
  }

  async hash(password: string) {
    const salt = randomBytes(16);
    const key = await this.derive(password, salt);
    return `${PREFIX}$${salt.toString('hex')}$${key.toString('hex')}`;
  }

  async verify(password: string, encoded: string | null | undefined) {
    const valid = typeof encoded === 'string' && /^scrypt\$32768\$8\$3\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(encoded);
    const parts = (valid ? encoded : DUMMY).split('$');
    const key = await this.derive(password, Buffer.from(parts[4], 'hex'));
    const equal = timingSafeEqual(key, Buffer.from(parts[5], 'hex'));
    // Unknown usernames still perform the same slow derivation before failing.
    return valid && equal;
  }
}
