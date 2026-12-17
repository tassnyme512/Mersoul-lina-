import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Patch, Post, Put } from '@nestjs/common';
import { AuditEntity, SkipAudit } from '../audit/decorators/audit.decorators.js';
import { AuthService } from './auth.service.js';
import { Public } from './decorators/public.decorator.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import {
  ChangeOwnPasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/password.dto.js';
import type { AuthUser } from './types/auth-user.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * POST /api/auth/login
   * Body: { "email": "...", "password": "..." }
   * Response: { "accessToken": "...", "user": { ..., "sites": [...] } }
   */
  @Public()
  @SkipAudit() // Successful and failed logins are recorded by the service.
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() data: LoginDto, @Ip() ipAddress: string) {
    return this.auth.login(data, ipAddress);
  }

  /** GET /api/auth/me: the signed-in user's profile and sites. */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.profile(user.id);
  }

  /** PATCH /api/auth/me { firstName?, lastName? }: the user changes their own name (logged). */
  @Patch('me')
  @AuditEntity('User')
  updateMe(@CurrentUser() user: AuthUser, @Body() data: UpdateProfileDto) {
    return this.auth.updateProfile(user.id, data);
  }

  /** PUT /api/auth/me/password { currentPassword, password }: changes one's own password. */
  @Put('me/password')
  @SkipAudit() // Recorded by the service, never the password.
  @HttpCode(HttpStatus.OK)
  async changeMyPassword(
    @CurrentUser() user: AuthUser,
    @Body() data: ChangeOwnPasswordDto,
    @Ip() ipAddress: string,
  ) {
    await this.auth.changeOwnPassword(user.id, data.currentPassword, data.password, ipAddress);
    return { message: 'Votre mot de passe a été changé.' };
  }

  /** GET /api/auth/me/logins: the user's 10 latest logins. */
  @Get('me/logins')
  myLogins(@CurrentUser() user: AuthUser) {
    return this.auth.recentLogins(user.id);
  }

  /**
   * POST /api/auth/forgot-password
   * Body: { "email": "..." }. Always answers 200: we never reveal whether the account exists.
   */
  @Public()
  @SkipAudit() // Recorded by the service, without any sensitive data.
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() data: ForgotPasswordDto, @Ip() ipAddress: string) {
    await this.auth.requestReset(data.email, ipAddress);
    return {
      message:
        'Si un compte existe pour cet email, un lien pour changer le mot de passe vient d’être envoyé.',
    };
  }

  /**
   * POST /api/auth/reset-password
   * Body: { "token": "<received in the email>", "password": "..." }
   */
  @Public()
  @SkipAudit() // The service records the action, never the password.
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async reset(@Body() data: ResetPasswordDto, @Ip() ipAddress: string) {
    const { email } = await this.auth.reset(data.token, data.password, ipAddress);
    return { message: 'Votre mot de passe a été changé.', email };
  }
}
