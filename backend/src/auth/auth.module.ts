import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { SiteGuard } from './guards/site.guard.js';

/**
 * Login and security.
 * The three guards apply to every API route, in this order:
 * 1. JwtAuthGuard: is the user signed in?
 * 2. RolesGuard  : does their role allow this action?
 * 3. SiteGuard   : do they have access to the site concerned?
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error('JWT_SECRET is missing from the .env file.');
        }
        return {
          secret,
          // Session lifetime (e.g. "8h"). After that, the user must sign in again.
          signOptions: {
            expiresIn: config.get('JWT_EXPIRES_IN', '8h') as unknown as number,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: SiteGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
