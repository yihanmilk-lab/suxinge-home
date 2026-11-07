import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const requestId = randomUUID();
    const parserStatus = exception && typeof exception === 'object' && 'status' in exception ? exception.status : undefined;
    const status = exception instanceof HttpException ? exception.getStatus() : parserStatus === 413 || parserStatus === 400 ? parserStatus : 500;
    let error = status >= 500 ? '服务暂时不可用，请稍后再试' : '请求无效';
    if (status === 413) error = '请求内容过大';
    if (exception instanceof HttpException && status < 500) {
      const body = exception.getResponse();
      if (typeof body === 'string') error = body;
      else if ('message' in body) {
        const message: unknown = body.message;
        if (typeof message === 'string') error = message;
        else if (Array.isArray(message)) error = message.filter((item): item is string => typeof item === 'string').join('；');
      }
    }
    // Never log a body, cookie, database URL or raw provider error.
    if (status >= 500) this.logger.error(JSON.stringify({ requestId, method: request.method, path: request.path, status }));
    response.setHeader('X-Request-Id', requestId);
    response.status(status).json({ statusCode: status, error, requestId });
  }
}
