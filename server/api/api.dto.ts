import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, Equals, IsArray, IsIn, IsObject, IsOptional, IsString, IsUUID, Length, MaxLength, ValidateNested } from 'class-validator';

export class MemoryItemDto {
  @IsOptional() @IsString() @MaxLength(500) summary?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(500, { each: true }) keywords?: string[];
}

export class ChatDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 500) message!: string;
  @IsOptional() @IsString() @MaxLength(64) roleId?: string;
  @IsOptional() @IsObject() customRole?: Record<string, unknown>;
  @IsOptional() @IsArray() @ArrayMaxSize(5) @ValidateNested({ each: true }) @Type(() => MemoryItemDto) memory?: MemoryItemDto[];
  @IsOptional() @IsUUID() conversationId?: string;
}

export class StoryRewriteDto {
  @IsString() @Length(1, 200) userInput!: string;
  @IsOptional() @IsIn(['release', 'reflect', 'conflict', 'reconcile']) direction?: string;
  @IsOptional() @IsObject() node?: Record<string, unknown>;
  @IsOptional() @IsObject() state?: Record<string, unknown>;
}

export class ImageDto { @IsString() @Length(1, 2000) prompt!: string; }

export class RabbitVoiceDto { @IsString() @Length(1, 1000) text!: string; }

export class LetterMessageDto {
  @IsOptional() @IsString() @MaxLength(16) from?: string;
  @IsOptional() @IsString() @MaxLength(1000) text?: string;
}

export class LetterDto {
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => LetterMessageDto) messages?: LetterMessageDto[];
  @IsOptional() @IsString() @MaxLength(2000) prompt?: string;
  @IsOptional() @IsString() @MaxLength(32) roleName?: string;
}

export class CustomRoleDto {
  @IsOptional() @IsString() @MaxLength(24) name?: string;
  @IsOptional() @IsString() @MaxLength(80) tagline?: string;
  @IsOptional() @IsString() @MaxLength(160) speakingStyle?: string;
  @IsOptional() @IsString() @MaxLength(80) relation?: string;
}

export class RoleRegenerateDto {
  @IsOptional() @IsObject() role?: Record<string, unknown>;
  @IsOptional() @IsIn(['appearance', 'personality', 'tone']) aspect?: string;
}

export class ChildDrawingDto { @IsString() @Length(30, 220000) image!: string; }
export class ChildStoryDto { @IsString() @Length(1, 700) description!: string; @IsString() @Length(1, 100) topic!: string; }

export class StoryVideoDto { @IsString() @Length(30, 220000) image!: string; @IsString() @Length(1, 1600) prompt!: string; }

export class ChildWishDto { @IsString() @Length(1, 1600) context!: string; }

export class ClassroomBranchDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 1800) story!: string;
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 300) action!: string;
  @Equals(true, { message: '请先确认可以将本次故事文字发送给AI服务' }) consent!: true;
}
