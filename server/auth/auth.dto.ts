import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

export class CredentialsDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsString()
  @Matches(/^[a-z0-9_]{3,32}$/, { message: '用户名须为 3–32 位英文字母、数字或下划线' })
  username!: string;

  // Password whitespace is significant; never normalize or trim credentials.
  @IsString()
  @Length(10, 128, { message: '密码长度须为 10–128 个字符' })
  @Matches(/\S/, { message: '密码不能全部为空格' })
  password!: string;
}
