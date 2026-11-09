import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { DatabaseService } from '../database/database.service.js';

export const SESSION_COOKIE = 'suxinge_session';
const SESSION_MS = 30 * 86400000;
const RENEW_INTERVAL_MS = 60 * 60 * 1000;
export type Viewer = { id: string; username?: string | null; saveHistory: boolean; retentionDays: number; historyVersion: number; expiresAt: Date | null; sessionId?: string };
export type ViewerRequest = Request & { viewer?: Viewer };

@Injectable()
export class SessionService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  credential() {
    const token = randomBytes(32).toString('base64url');
    return { token, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + SESSION_MS) };
  }

  tokenHash(request: Request) {
    const token = request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
    return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? createHash('sha256').update(token).digest('hex') : undefined;
  }

  async resolve(request: Request, response: Response, setCookie = true): Promise<Viewer> {
    const db = this.database.require();
    const token = request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
    const tokenHash = this.tokenHash(request);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_MS);
    if (token && tokenHash) {
      const owner = await db.session.findUnique({ where: { tokenHash }, select: { userId: true } });
      if (owner) {
        const viewer = await db.$transaction(async tx => {
          // Renewal and logout use the same owner lock: a revoked session is never revived.
          await tx.$queryRaw`SELECT id FROM users WHERE id = ${owner.userId}::uuid FOR UPDATE`;
          const session = await tx.session.findUnique({ where: { tokenHash }, include: { user: true } });
          if (!session || session.expiresAt <= now || (session.user.expiresAt && session.user.expiresAt <= now)) return undefined;
          // Active sessions stay valid for 30 days, but the expiry row is rewritten at most hourly.
          const renew = this.needsRenewal(session.expiresAt, now)
            || (!session.user.username && (!session.user.expiresAt || this.needsRenewal(session.user.expiresAt, now)));
          let user = session.user;
          if (renew) {
            await tx.session.update({ where: { id: session.id }, data: { expiresAt } });
            if (!session.user.username) user = await tx.user.update({ where: { id: session.userId }, data: { expiresAt } });
          }
          return { id: user.id, username: user.username, saveHistory: user.saveHistory, retentionDays: user.retentionDays,
            historyVersion: user.historyVersion, expiresAt: user.expiresAt, sessionId: session.id, renewed: renew };
        });
        if (viewer) {
          if (setCookie && viewer.renewed) this.cookie(response, token);
          const { renewed: _renewed, ...identity } = viewer;
          return identity;
        }
      }
    }
    const credential = this.credential();
    const user = await db.user.create({ data: {
      expiresAt,
      sessions: { create: { tokenHash: credential.tokenHash, expiresAt } },
    }, include: { sessions: { select: { id: true } } } });
    if (setCookie) this.cookie(response, credential.token);
    return { id: user.id, username: user.username, saveHistory: user.saveHistory, retentionDays: user.retentionDays,
      historyVersion: user.historyVersion, expiresAt: user.expiresAt, sessionId: user.sessions[0].id };
  }

  private needsRenewal(expiresAt: Date, now: Date) {
    return expiresAt.getTime() - now.getTime() <= SESSION_MS - RENEW_INTERVAL_MS;
  }

  async optional(request: ViewerRequest, response: Response) {
    if (!this.database.ready) return undefined;
    return request.viewer ?? await this.resolve(request, response);
  }

  clear(response: Response) {
    response.clearCookie(SESSION_COOKIE, { path: '/api', httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
  }

  cookie(response: Response, token: string) {
    response.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api', maxAge: SESSION_MS });
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(SessionService) private readonly sessions: SessionService) {}
  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<ViewerRequest>();
    request.viewer = await this.sessions.resolve(request, http.getResponse<Response>());
    return true;
  }
}
