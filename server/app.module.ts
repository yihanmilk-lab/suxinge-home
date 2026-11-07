import { Module } from '@nestjs/common';
import { ApiController } from './api/api.controller.js';
import { NarrativeService } from './narrative/narrative.service.js';
import { SafetyModule } from './safety/safety.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';
import { ChatService } from './chat/chat.service.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [SafetyModule, PersistenceModule, AuthModule],
  controllers: [ApiController],
  providers: [NarrativeService, ChatService],
})
export class AppModule {}
