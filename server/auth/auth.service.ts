import { BadRequestException, ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { DatabaseService } from '../database/database.service.js';
import { PersistenceService } from '../persistence/persistence.service.js';
import { SessionService } from '../persistence/session.service.js';
import { AuthThrottleService } from './auth-throttle.service.js';
import type { CredentialsDto } from './auth.dto.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class AuthService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(PersistenceService) private readonly persistence: PersistenceService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(AuthThrottleService) private readonly throttle: AuthThrottleService) {}

  async me(request: Request, response: Response) {
    return this.persistence.profile(await this.sessions.resolve(request, response));
  }

  async register(body: CredentialsDto, request: Request, response: Response) {
    await this.throttle.consume(request.socket.remoteAddress || 'unknown', body.username);
    const db = this.database.require();
    if (await db.user.findUnique({ where: { username: body.username }, select: { id: true } })) {
      throw new ConflictException('用户名已被使用，请更换用户名或直接登录');
    }
    // Do not emit the old visitor cookie before replacing it with the registered session.
    const viewer = await this.sessions.resolve(request, response, false);
    if (viewer.username) throw new BadRequestException('请先退出当前账号，再注册新账号');
    const passwordHash = await this.passwords.hash(body.password);
    const credential = this.sessions.credential();
    try {
      const user = await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${viewer.id}::uuid FOR UPDATE`;
        const current = await tx.user.findUnique({ where: { id: viewer.id } });
        if (!current || current.username || !current.expiresAt || current.expiresAt <= new Date()
          || !await tx.session.findFirst({ where: { id: viewer.sessionId, userId: viewer.id, expiresAt: { gt: new Date() } } })) {
          throw new ConflictException('当前身份已变化，请刷新后重试');
        }
        // Promotion preserves the visitor's owned rows but invalidates every old credential.
        const updated = await tx.user.update({ where: { id: current.id }, data: {
          username: body.username, passwordHash, expiresAt: null, historyVersion: { increment: 1 },
        } });
        await tx.session.deleteMany({ where: { userId: current.id } });
        await tx.session.create({ data: { userId: current.id, tokenHash: credential.tokenHash, expiresAt: credential.expiresAt } });
        return updated;
      });
      this.sessions.cookie(response, credential.token);
      return this.persistence.profile(user);
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('用户名已被使用，请更换用户名或直接登录');
      }
      throw error;
    }
  }

  async login(body: CredentialsDto, request: Request, response: Response) {
    await this.throttle.consume(request.socket.remoteAddress || 'unknown', body.username);
    const db = this.database.require();
    const account = await db.user.findUnique({ where: { username: body.username } });
    const valid = await this.passwords.verify(body.password, account?.passwordHash);
    if (!valid || !account) throw new UnauthorizedException('用户名或密码错误');
    const credential = this.sessions.credential();
    const previousHash = this.sessions.tokenHash(request);
    const previous = previousHash ? await db.session.findUnique({ where: { tokenHash: previousHash }, select: { userId: true } }) : undefined;
    const user = await db.$transaction(async tx => {
      // Deterministic lock order also covers switching between accounts in two tabs.
      for (const id of [...new Set([account.id, ...(previous ? [previous.userId] : [])])].sort()) {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`;
      }
      const current = await tx.user.findUnique({ where: { id: account.id } });
      if (!current || !current.username || current.passwordHash !== account.passwordHash) throw new UnauthorizedException('用户名或密码错误');
      if (previousHash) await tx.session.deleteMany({ where: { tokenHash: previousHash } });
      await tx.session.create({ data: { userId: current.id, tokenHash: credential.tokenHash, expiresAt: credential.expiresAt } });
      // Keep a small, bounded set of independent device sessions. Logout revokes only this one.
      const extra = await tx.session.findMany({ where: { userId: current.id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: 10, select: { id: true } });
      if (extra.length) await tx.session.deleteMany({ where: { userId: current.id, id: { in: extra.map(item => item.id) } } });
      return current;
    });
    this.sessions.cookie(response, credential.token);
    return this.persistence.profile(user);
  }

  async logout(request: Request, response: Response) {
    const db = this.database.require();
    const tokenHash = this.sessions.tokenHash(request);
    const owner = tokenHash ? await db.session.findUnique({ where: { tokenHash }, select: { userId: true } }) : undefined;
    if (owner && tokenHash) {
      await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${owner.userId}::uuid FOR UPDATE`;
        await tx.session.deleteMany({ where: { userId: owner.userId, tokenHash } });
      });
    }
    this.sessions.clear(response);
    return { ok: true };
  }
}
