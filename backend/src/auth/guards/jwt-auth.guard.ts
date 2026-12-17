import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../auth.service.js';
import { PUBLIC_KEY } from '../decorators/public.decorator.js';
import type { TokenPayload } from '../types/auth-user.js';

/**
 * 1st check of every request: is the user signed in?
 * Checks the token in the "Authorization: Bearer <token>" header, then puts the user
 * on the request. Applied to every route, except those marked @Public().
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const [type, token] = (request.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Vous devez être connecté.');
    }

    let content: TokenPayload;
    try {
      content = await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Session expirée ou invalide. Veuillez vous reconnecter.');
    }

    const user = await this.auth.loadAuthUser(content.sub);
    if (!user) {
      throw new UnauthorizedException('Compte introuvable ou désactivé.');
    }

    request.user = user;
    return true;
  }
}
