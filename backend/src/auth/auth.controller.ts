import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { SansAudit } from '../audit/decorators/audit.decorators.js';
import { AuthService } from './auth.service.js';
import { Public } from './decorators/public.decorator.js';
import { UtilisateurCourant } from './decorators/utilisateur-courant.decorator.js';
import { ConnexionDto } from './dto/connexion.dto.js';
import type { UtilisateurConnecte } from './types/utilisateur-connecte.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * POST /api/auth/connexion
   * Corps : { "email": "...", "motDePasse": "..." }
   * Réponse : { "accessToken": "...", "utilisateur": { ..., "sites": [...] } }
   */
  @Public()
  @SansAudit() // La connexion et ses échecs sont enregistrés par le service.
  @Post('connexion')
  @HttpCode(HttpStatus.OK)
  connexion(@Body() donnees: ConnexionDto, @Ip() adresseIP: string) {
    return this.auth.connexion(donnees, adresseIP);
  }

  /** GET /api/auth/moi : le profil de l'utilisateur connecté et ses sites. */
  @Get('moi')
  moi(@UtilisateurCourant() utilisateur: UtilisateurConnecte) {
    return this.auth.profil(utilisateur.id);
  }
}
