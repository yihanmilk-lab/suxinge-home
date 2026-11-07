import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { dtoPipe } from '../common/dto-pipe.js';
import { CredentialsDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Get('me') me(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.me(request, response);
  }

  @Post('register') @HttpCode(200)
  register(@Body(dtoPipe(CredentialsDto)) body: CredentialsDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.register(body, request, response);
  }

  @Post('login') @HttpCode(200)
  login(@Body(dtoPipe(CredentialsDto)) body: CredentialsDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.login(body, request, response);
  }

  @Post('logout') @HttpCode(200)
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.logout(request, response);
  }
}
