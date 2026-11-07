import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';

export class PreferencesDto {
  @IsOptional() @IsBoolean() saveHistory?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(365) retentionDays?: number;
}

export class SavedRoleDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 24) name!: string;
  @IsString() @MaxLength(160) description!: string;
  @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(24, { each: true }) traits!: string[];
  @IsString() @MaxLength(160) speakingStyle!: string;
  @IsString() @MaxLength(160) responseStyle!: string;
  @IsString() @MaxLength(32) salutation!: string;
  @IsOptional() @IsString() @MaxLength(2048) image?: string;
}

export class PageDto {
  @IsOptional() @IsUUID() before?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 50;
}
