import { Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  readonly client: PrismaClient | undefined;
  ready = false;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (connectionString) {
      try {
        // adapter-pg serializes DateTime values without an offset. Every pooled connection
        // must use UTC, independently of the machine/database's default time zone.
        const url = new URL(connectionString);
        url.searchParams.set('options', `${url.searchParams.get('options') ?? ''} -c timezone=UTC`.trim());
        const adapter = new PrismaPg({ connectionString: url.toString(), max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000 });
        this.client = new PrismaClient({ adapter });
      } catch {
        this.logger.warn('数据库连接配置无效；数据保存服务未启用。');
      }
    }
  }

  async onModuleInit() {
    if (!this.client) return;
    try {
      await this.client.$connect();
      await this.client.user.count();
      this.ready = true;
    } catch {
      this.logger.warn('数据库暂不可用；聊天仍可使用，数据保存接口返回 503。请运行 db:setup 或 db:migrate 后重启。');
      await this.client.$disconnect();
    }
  }

  require() {
    if (!this.ready || !this.client) throw new ServiceUnavailableException('数据库尚未就绪，请启动数据库并完成迁移后重启后端');
    return this.client;
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
    this.ready = false;
  }
}
