import 'reflect-metadata';
import { BadGatewayException, Body, Controller, Get, HttpCode, HttpStatus, Inject, Injectable, Module, Post, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsObject, IsOptional, IsString, Length, MaxLength, ValidateNested } from 'class-validator';
import { resolve } from 'node:path';
import { loadLocalEnv } from './env.js';
import { qwenImage } from './aiClients.js';
import { generateText } from './generate.js';
import { generateAiReply, getProviderHealth } from './replyChain.js';
import { buildSafetyResponse, classifySafety } from './safetyRouter.js';

throw new Error('旧的单文件 NestJS 入口已停用，请使用 npm start 启动模块化后端');

loadLocalEnv();
loadLocalEnv({ fileName: '.env' });

const DIRECTION_LABELS: Record<string, string> = {
  release: '释怀（让这一段轻轻地放下）', reflect: '反思（向内看看自己）',
  conflict: '冲突（保留一点温和的张力）', reconcile: '和解（让心慢慢靠拢）'
};
const ROLE_ASPECTS: Record<string, string> = {
  appearance: '外貌与形象', personality: '性格与特质', tone: '说话方式与语气'
};

class MemoryItemDto {
  @IsOptional() @IsString() @MaxLength(500) summary?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) keywords?: string[];
}
class ChatDto {
  @IsString() @Length(1, 500) message!: string;
  @IsOptional() @IsString() @MaxLength(64) roleId?: string;
  @IsOptional() @IsObject() customRole?: Record<string, unknown>;
  @IsOptional() @IsArray() @ArrayMaxSize(5) @ValidateNested({ each: true }) @Type(() => MemoryItemDto) memory?: MemoryItemDto[];
}
class StoryRewriteDto {
  @IsString() @Length(1, 200) userInput!: string;
  @IsOptional() @IsIn(['release', 'reflect', 'conflict', 'reconcile']) direction?: string;
  @IsOptional() @IsObject() node?: Record<string, unknown>;
  @IsOptional() @IsObject() state?: Record<string, unknown>;
}
class ImageDto { @IsString() @Length(1, 2000) prompt!: string; }
class LetterMessageDto { @IsOptional() @IsString() @MaxLength(16) from?: string; @IsOptional() @IsString() @MaxLength(1000) text?: string; }
class LetterDto {
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => LetterMessageDto) messages?: LetterMessageDto[];
  @IsOptional() @IsString() @MaxLength(2000) prompt?: string;
  @IsOptional() @IsString() @MaxLength(32) roleName?: string;
}
class CustomRoleDto {
  @IsOptional() @IsString() @MaxLength(24) name?: string;
  @IsOptional() @IsString() @MaxLength(80) tagline?: string;
  @IsOptional() @IsString() @MaxLength(160) speakingStyle?: string;
  @IsOptional() @IsString() @MaxLength(80) relation?: string;
}
class RoleRegenerateDto { @IsOptional() @IsObject() role?: Record<string, unknown>; @IsOptional() @IsIn(['appearance', 'personality', 'tone']) aspect?: string; }

function parseRoleJson(text: string) {
  const cleaned = String(text || '').replace(/```(?:json)?/gi, '').trim();
  try { return JSON.parse(cleaned); } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('角色生成结果无法解析');
  }
}

@Injectable()
class NarrativeService {
  async rewrite(body: StoryRewriteDto) {
    const safety = classifySafety(body.userInput);
    if (safety.shouldBlockGeneration) return { rewrite: '', source: 'safety-router', latency: 0, ...buildSafetyResponse() };
    const node = body.node ?? {}; const state = body.state ?? {};
    const systemPrompt = [
      '你是「素心阁」的叙事共创者，帮对方把一段疗愈故事的分支，改写成更贴合他此刻心境的样子。',
      '要求：', '1. 用古风、温婉、安静不冷清的中文写，语气克制，不堆砌辞藻。',
      '2. 输出一段 40–90 字的叙事旁白，可以包含一句素心兔的对白。',
      '3. 不进行心理诊断，不承诺疗效，不出现「我理解你」「深呼吸」「慢慢来」这类套话。',
      '4. 直接输出正文，不要标题、不要 Markdown、不要 emoji、不要列表符号。'
    ].join('\n');
    const userPrompt = [
      `故事节点：《${node.title || '未命名'}》`, `场景：${node.scene || '素心阁'}`, `剧情：${node.function || ''}`,
      `此刻状态：安心度${state['安心度'] ?? '—'}、表达度${state['表达度'] ?? '—'}、勇气值${state['勇气值'] ?? '—'}`,
      '', `对方希望故事朝「${DIRECTION_LABELS[body.direction ?? 'release']}」的方向走，他这样写：`, body.userInput, '', '请把这个节点改写成一个新的、更贴合上面走向的段落。'
    ].filter(Boolean).join('\n');
    try { const result = await generateText({ systemPrompt, userPrompt }); return { rewrite: result.text, source: result.source, latency: result.latency, safetyClass: safety.level }; }
    catch (error) { throw new BadGatewayException(error instanceof Error ? error.message : '改写失败'); }
  }

  async letter(body: LetterDto) {
    const roleName = body.roleName || '素心兔';
    const transcript = (body.messages ?? []).slice(-12).map((item) => {
      const text = String(item.text || '').trim(); return text ? `${item.from === 'me' ? '我' : roleName}：${text}` : '';
    }).filter(Boolean).join('\n');
    const prompt = String(body.prompt || '').trim();
    if (!transcript && !prompt) throw new BadGatewayException('请先写一点想说的内容，或提供对话记录');
    const userPrompt = transcript ? `请根据下面这段对话，写一封给未来自己的信：\n\n${transcript}` : `对方想写这样一封信，请你帮他把这份心意写成完整、温柔的一封信：\n\n${prompt}`;
    if (classifySafety(userPrompt).shouldBlockGeneration) return { letter: '', source: 'safety-router', latency: 0, ...buildSafetyResponse() };
    const systemPrompt = '你是「素心阁」的执笔人，替对方把一段对话整理成一封温柔、真诚的信，写给未来的自己。\n要求：\n1. 古风、温婉、克制，不堆砌辞藻，不空喊口号。\n2. 150–260 字，可以分行，但不要标题、不要 Markdown、不要 emoji。\n3. 抓住对话里真实发生过的片段，不要泛泛而谈。\n4. 结尾落款「—— 记于素心阁」。';
    try { const result = await generateText({ systemPrompt, userPrompt, maxTokens: 500, temperature: 0.85 }); return { letter: result.text, source: result.source, latency: result.latency }; }
    catch (error) { throw new BadGatewayException(error instanceof Error ? error.message : '写信失败'); }
  }

  async regenerateRole(body: RoleRegenerateDto) {
    const role = body.role ?? {}; const aspect = ROLE_ASPECTS[body.aspect ?? 'personality'];
    const systemPrompt = '你是「素心阁」的角色设计师，负责重新塑造一个陪伴角色。\n要求：\n1. 只输出一个严格的 JSON 对象，不要任何额外文字、不要 Markdown 代码块。\n2. 字段：name（角色名，2–6 字）、description（陪伴说明，20 字内）、traits（3 个特质，各 2–6 字）、speakingStyle（说话方式，10 字内）、responseStyle（回应倾向，10 字内）、salutation（专属称呼，4 字内）。\n3. 古风、温婉，符合素心阁气质，不出现现代网络语。';
    const userPrompt = [`现有角色：${role.name || '未命名'}`, role.description ? `陪伴说明：${role.description}` : '', Array.isArray(role.traits) && role.traits.length ? `特质：${role.traits.join('、')}` : '', `需要重点重塑的方面：${aspect}`, '', '请给出重生成后的角色 JSON。'].filter(Boolean).join('\n');
    try { const result = await generateText({ systemPrompt, userPrompt, maxTokens: 400, temperature: 0.9 }); return { role: parseRoleJson(result.text), source: result.source, latency: result.latency }; }
    catch (error) { throw new BadGatewayException(error instanceof Error ? error.message : '角色生成失败'); }
  }
}

@Controller('api')
class ApiController {
  constructor(@Inject(NarrativeService) private readonly narrative: NarrativeService) {}
  @Get('health') health() { return { ok: true, ...getProviderHealth() }; }
  @Post('chat') @HttpCode(HttpStatus.OK) async chat(@Body() body: ChatDto) {
    const payload = { message: body.message.trim(), roleId: body.roleId || 'niangqin', customRole: body.customRole, memory: body.memory || [] };
    if (classifySafety(payload.message).shouldBlockGeneration) return { reply: buildSafetyResponse().safetyMessage, roleId: payload.roleId, roleName: '安全支持', source: 'safety-router', model: 'local', latency: 0, degraded: false, ...buildSafetyResponse() };
    try { return await generateAiReply({ payload }); }
    catch (error) { return { reply: '娘亲在的，只是这句话一时没接住，再说一次好不好。', roleId: payload.roleId, source: 'local-fallback', model: 'local', latency: 0, degraded: true, error: error instanceof Error ? error.message : 'unknown error' }; }
  }
  @Get('roles') async roles() { const { listRoles } = await import('./persona/roles.js'); return { roles: listRoles() }; }
  @Post('roles/custom') async customRole(@Body() body: CustomRoleDto) { const { createCustomRole } = await import('./persona/roles.js'); return createCustomRole(body); }
  @Post('story/rewrite') @HttpCode(HttpStatus.OK) rewrite(@Body() body: StoryRewriteDto) { return this.narrative.rewrite(body); }
  @Post('letter') @HttpCode(HttpStatus.OK) letter(@Body() body: LetterDto) { return this.narrative.letter(body); }
  @Post('role/regenerate') @HttpCode(HttpStatus.OK) regenerateRole(@Body() body: RoleRegenerateDto) { return this.narrative.regenerateRole(body); }
  @Post('image') @HttpCode(HttpStatus.OK) async image(@Body() body: ImageDto) {
    if (classifySafety(body.prompt).shouldBlockGeneration) return { error: '这段内容暂不生成画面，请先关注此刻的安全。', ...buildSafetyResponse() };
    try { const result = await qwenImage({ prompt: body.prompt }); return { imageUrl: result.imageUrl, source: result.provider, model: result.model }; }
    catch (error) { throw new BadGatewayException(error instanceof Error ? error.message : '图片生成服务暂时不可用'); }
  }
}

@Module({ controllers: [ApiController], providers: [NarrativeService] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: true });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: false, transformOptions: { enableImplicitConversion: false } }));
  app.enableCors({ origin: false, methods: ['GET', 'POST', 'OPTIONS'], allowedHeaders: ['Content-Type'] });
  app.useStaticAssets(resolve(process.cwd(), process.env.STATIC_DIR || 'dist'), { index: 'index.html', fallthrough: true });
  const port = Number(process.env.API_PORT || process.env.PORT || 5190);
  await app.listen(port, '127.0.0.1');
  const health = getProviderHealth();
  console.log(`素心阁 NestJS 后端已启动 → http://127.0.0.1:${port}`);
  console.log(`  当前 provider：${health.selected}；降级链：${health.chain.join(' → ')}`);
}
bootstrap();
