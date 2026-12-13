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
 * Connexion et sécurité.
 * Les trois gardes s'appliquent à toutes les routes de l'API, dans cet ordre :
 * 1. JwtAuthGuard : l'utilisateur est-il connecté ?
 * 2. RolesGuard   : son rôle lui permet-il cette action ?
 * 3. SiteGuard    : a-t-il accès au site concerné ?
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error('JWT_SECRET est manquant dans le fichier .env.');
        }
        return {
          secret,
          // Durée de vie d'une session (ex. "8h"). Après, l'utilisateur doit se reconnecter.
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
