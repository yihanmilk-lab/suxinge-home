import { Body, Controller, Delete, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { dtoPipe } from '../common/dto-pipe.js';
import { PageDto, PreferencesDto, SavedRoleDto } from './persistence.dto.js';
import { PersistenceService } from './persistence.service.js';
import { SessionGuard, SessionService, type Viewer, type ViewerRequest } from './session.service.js';

@Controller()
@UseGuards(SessionGuard)
export class PersistenceController {
  constructor(@Inject(PersistenceService) private readonly persistence: PersistenceService,
    @Inject(SessionService) private readonly sessions: SessionService) {}

  private viewer(request: ViewerRequest): Viewer {
    if (!request.viewer) throw new Error('SessionGuard did not resolve a viewer');
    return request.viewer;
  }

  @Get('me') me(@Req() request: ViewerRequest) { return this.persistence.profile(this.viewer(request)); }
  @Patch('me/preferences') preferences(@Req() request: ViewerRequest, @Body(dtoPipe(PreferencesDto)) body: PreferencesDto) {
    return this.persistence.preferences(this.viewer(request), body);
  }
  @Delete('me/data') clear(@Req() request: ViewerRequest) { return this.persistence.clearData(this.viewer(request)); }
  @Delete('me') async erase(@Req() request: ViewerRequest, @Res({ passthrough: true }) response: Response) {
    const result = await this.persistence.eraseIdentity(this.viewer(request));
    this.sessions.clear(response);
    return result;
  }
  @Put('roles/:id') @HttpCode(200) saveRole(@Req() request: ViewerRequest, @Param('id') id: string, @Body(dtoPipe(SavedRoleDto)) body: SavedRoleDto) {
    return this.persistence.saveRole(this.viewer(request), id, body);
  }
  @Delete('roles/:id') deleteRole(@Req() request: ViewerRequest, @Param('id') id: string) {
    return this.persistence.deleteRole(this.viewer(request), id);
  }
  @Get('conversations') list(@Req() request: ViewerRequest, @Query(dtoPipe(PageDto)) page: PageDto) {
    return this.persistence.conversations(this.viewer(request), page);
  }
  @Get('conversations/:id/messages') messages(@Req() request: ViewerRequest, @Param('id', ParseUUIDPipe) id: string, @Query(dtoPipe(PageDto)) page: PageDto) {
    return this.persistence.messages(this.viewer(request), id, page);
  }
  @Delete('conversations/:id') remove(@Req() request: ViewerRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.persistence.deleteConversation(this.viewer(request), id);
  }
}
