import { type Type, ValidationPipe } from '@nestjs/common';

// tsx/esbuild does not emit design:paramtypes. An explicit expectedType keeps DTO validation active.
export function dtoPipe(type: Type<unknown>, options: { forbidNonWhitelisted?: boolean } = {}) {
  return new ValidationPipe({ expectedType: type, transform: true, whitelist: true, forbidUnknownValues: true, ...options });
}
