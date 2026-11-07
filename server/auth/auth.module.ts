import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { AuthThrottleService } from './auth-throttle.service.js';

@Module({ imports: [PersistenceModule], controllers: [AuthController],
  providers: [AuthService, PasswordService, AuthThrottleService] })
export class AuthModule {}
