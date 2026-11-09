import { BadGatewayException, Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Req, Res, BadRequestException, ParseUUIDPipe } from '@nestjs/common';
import type { Response } from 'express';
import { startStoryVideo, getStoryVideo, validateVideoImage } from '../storyVideo.js';
import { describeChildDrawing } from '../childVision.js';
import { qwenImage } from '../aiClients.js';
import { NarrativeService } from '../narrative/narrative.service.js';
import { createCustomRole } from '../persona/roles.js';
import { getProviderHealth } from '../replyChain.js';
import { dtoPipe } from '../common/dto-pipe.js';
import { ChatService } from '../chat/chat.service.js';
import { DatabaseService } from '../database/database.service.js';
import { PersistenceService } from '../persistence/persistence.service.js';
import { SessionService, type ViewerRequest } from '../persistence/session.service.js';
import { SafetyService } from '../safety/safety.service.js';
import { synthesizeRabbitVoice } from '../rabbitVoice.js';
import { RabbitVoiceDto } from './api.dto.js';
import { ChatDto, CustomRoleDto, ImageDto, LetterDto, RoleRegenerateDto, StoryRewriteDto, ChildDrawingDto, ChildStoryDto, StoryVideoDto, ChildWishDto, ClassroomBranchDto } from './api.dto.js';

@Controller()
export class ApiController {
  constructor(
    @Inject(NarrativeService)
    private readonly narrativeService: NarrativeService,
    @Inject(SafetyService)
    private readonly safetyService: SafetyService,
    @Inject(ChatService) private readonly chatService: ChatService,
    @Inject(PersistenceService) private readonly persistence: PersistenceService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}

  @Get('health')
  health() {
    return { ok: true, ...getProviderHealth(), database: { configured: Boolean(process.env.DATABASE_URL), ready: this.database.ready } };
  }

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async chat(@Body(dtoPipe(ChatDto)) body: ChatDto, @Req() request: ViewerRequest, @Res({ passthrough: true }) response: Response) {
    return this.chatService.reply(body, await this.sessions.optional(request, response));
  }

  @Post('rabbit/voice')
  @HttpCode(HttpStatus.OK)
  async rabbitVoice(@Body(dtoPipe(RabbitVoiceDto)) body: RabbitVoiceDto, @Res() response: Response) {
    try {
      const audio = await synthesizeRabbitVoice(body.text);
      response.type('audio/mpeg').send(audio);
    } catch { throw new BadGatewayException('兔兔的声音暂时不可用'); }
  }

  @Get('roles')
  async roles(@Req() request: ViewerRequest, @Res({ passthrough: true }) response: Response) {
    return this.persistence.roles(await this.sessions.optional(request, response));
  }

  @Post('roles/custom')
  async customRole(@Body(dtoPipe(CustomRoleDto)) body: CustomRoleDto, @Req() request: ViewerRequest, @Res({ passthrough: true }) response: Response) {
    const result = createCustomRole(body);
    if (result.ok && result.role) {
      const viewer = await this.sessions.optional(request, response);
      if (viewer) {
        const speakingStyle = body.speakingStyle?.trim() || '';
        const relation = body.relation?.trim() || '';
        await this.persistence.saveRole(viewer, result.role.id, {
          name: result.role.name, description: result.role.tagline,
          traits: relation ? [relation.slice(0, 24)] : [],
          speakingStyle, responseStyle: relation, salutation: '你',
        });
      }
    }
    return result;
  }

  @Post('story/drawing')
  @HttpCode(HttpStatus.OK)
  async drawing(@Body(dtoPipe(ChildDrawingDto)) body: ChildDrawingDto) {
    try {
      const description = await describeChildDrawing(body.image);
      if (this.safetyService.blocked(description)) return { description: '', ...this.safetyService.response() };
      return { description };
    } catch { throw new BadGatewayException('画面理解暂不可用，请检查视觉模型配置'); }
  }

  @Post('story/children')
  @HttpCode(HttpStatus.OK)
  childStory(@Body(dtoPipe(ChildStoryDto)) body: ChildStoryDto) {
    return this.narrativeService.childStory(body);
  }

  @Post('story/video')
  @HttpCode(HttpStatus.OK)
  async createStoryVideo(@Body(dtoPipe(StoryVideoDto)) body: StoryVideoDto) {
    if (!validateVideoImage(body.image)) throw new BadRequestException('视频首帧格式不支持');
    if (this.safetyService.blocked(body.prompt)) return { status: 'BLOCKED', ...this.safetyService.response() };
    try { return await startStoryVideo(body); }
    catch { throw new BadGatewayException('视频任务提交失败，请检查服务配置、权限和额度'); }
  }

  @Get('story/video/:taskId')
  async storyVideo(@Param('taskId', new ParseUUIDPipe()) taskId: string) {
    try { return await getStoryVideo(taskId); }
    catch { throw new BadGatewayException('视频状态查询失败，任务可能已过期或服务已重启'); }
  }

  @Post('story/wish')
  @HttpCode(HttpStatus.OK)
  childWish(@Body(dtoPipe(ChildWishDto)) body: ChildWishDto) { return this.narrativeService.childWish(body.context); }

  @Post('classroom/branch')
  @HttpCode(HttpStatus.OK)
  classroomBranch(@Body(dtoPipe(ClassroomBranchDto, { forbidNonWhitelisted: true })) body: ClassroomBranchDto) {
    return this.narrativeService.classroomBranch(body);
  }

  @Post('story/rewrite')
  @HttpCode(HttpStatus.OK)
  rewrite(@Body(dtoPipe(StoryRewriteDto)) body: StoryRewriteDto) {
    return this.narrativeService.rewrite(body);
  }

  @Post('letter')
  @HttpCode(HttpStatus.OK)
  letter(@Body(dtoPipe(LetterDto)) body: LetterDto) {
    return this.narrativeService.letter(body);
  }

  @Post('role/regenerate')
  @HttpCode(HttpStatus.OK)
  regenerateRole(@Body(dtoPipe(RoleRegenerateDto)) body: RoleRegenerateDto) {
    return this.narrativeService.regenerateRole(body);
  }

  @Post('image')
  @HttpCode(HttpStatus.OK)
  async image(@Body(dtoPipe(ImageDto)) body: ImageDto) {
    if (this.safetyService.blocked(body.prompt)) {
      return { error: '这段内容暂不生成画面，请先关注此刻的安全。', ...this.safetyService.response() };
    }
    try {
      const result = await qwenImage({ prompt: body.prompt });
      return { imageUrl: result.imageUrl, source: result.provider, model: result.model };
    } catch (error) {
      throw new BadGatewayException(error instanceof Error ? error.message : '图片生成服务暂时不可用');
    }
  }
}
