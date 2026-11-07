import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { PersistenceController } from './persistence.controller.js';
import { PersistenceService } from './persistence.service.js';
import { SessionGuard, SessionService } from './session.service.js';

@Module({ imports: [DatabaseModule], controllers: [PersistenceController],
  providers: [PersistenceService, SessionService, SessionGuard], exports: [PersistenceService, SessionService, DatabaseModule] })
export class PersistenceModule {}
