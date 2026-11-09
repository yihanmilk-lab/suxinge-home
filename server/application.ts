import 'reflect-metadata';
import './config/load-env.js';
import { NestFactory } from '@nestjs/core';
import { ForbiddenException, type LogLevel } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import { resolve } from 'node:path';
import { AppModule } from './app.module.js';
import { ApiErrorFilter } from './common/api-error.filter.js';

const DEFAULT_ORIGINS = ['http://127.0.0.1:5190', 'http://127.0.0.1:5200', 'http://localhost:5190', 'http://localhost:5200', 'http://127.0.0.1:5201', 'http://localhost:5201'];

function allowedOrigins() {
  const extra = (process.env.ALLOWED_ORIGINS ?? '').split(',').map(item => item.trim()).filter(Boolean);
  return new Set([...DEFAULT_ORIGINS, ...extra]);
}

export async function createApplication(options: { logger?: false | LogLevel[]; staticAssets?: boolean } = {}) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: options.logger });
  // Only the local reverse proxy may supply the public HTTPS scheme.
  app.set('trust proxy', 'loopback');
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new ApiErrorFilter());
  app.useBodyParser('json', { limit: '256kb' });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.path.startsWith('/api')) {
      response.setHeader('Cache-Control', 'no-store');
      const origin = request.headers.origin;
      if (origin && !allowedOrigins().has(origin) && origin !== `${request.protocol}://${request.headers.host}`) {
        next(new ForbiddenException('请求来源不受信任'));
        return;
      }
      // Cross-site form/text requests must not mutate a cookie-authenticated API.
      if (['POST', 'PATCH', 'PUT'].includes(request.method) && !request.is('application/json')) {
        next(new ForbiddenException('请使用 JSON 格式请求'));
        return;
      }
    }
    next();
  });
  if (options.staticAssets !== false) app.useStaticAssets(resolve(process.cwd(), process.env.STATIC_DIR || 'dist'), { index: 'index.html', fallthrough: true });
  app.enableShutdownHooks();
  return app;
}
