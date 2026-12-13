import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { SansAudit } from '../audit/decorators/audit.decorators.js';
import { AuthService } from './auth.service.js';
import { Public } from './decorators/public.decorator.js';
import { UtilisateurCourant } from './decorators/utilisateur-courant.decorator.js';
import { ConnexionDto } from './dto/connexion.dto.js';
import { MotDePasseOublieDto, ReinitialiserMotDePasseDto } from './dto/mot-de-passe.dto.js';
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

  /**
   * POST /api/auth/mot-de-passe-oublie
   * Corps : { "email": "..." }. Répond toujours 200 : on ne révèle pas si le compte existe.
   */
  @Public()
  @SansAudit() // Enregistré par le service, sans aucune donnée sensible.
  @Post('mot-de-passe-oublie')
  @HttpCode(HttpStatus.OK)
  async motDePasseOublie(@Body() donnees: MotDePasseOublieDto, @Ip() adresseIP: string) {
    await this.auth.demanderReinitialisation(donnees.email, adresseIP);
    return {
      message:
        'Si un compte existe pour cet email, un lien pour changer le mot de passe vient d’être envoyé.',
    };
  }

  /**
   * POST /api/auth/reinitialiser-mot-de-passe
   * Corps : { "jeton": "<reçu dans l'email>", "motDePasse": "..." }
   */
  @Public()
  @SansAudit() // Le service enregistre l'action, jamais le mot de passe.
  @Post('reinitialiser-mot-de-passe')
  @HttpCode(HttpStatus.OK)
  async reinitialiser(@Body() donnees: ReinitialiserMotDePasseDto, @Ip() adresseIP: string) {
    const { email } = await this.auth.reinitialiser(donnees.jeton, donnees.motDePasse, adresseIP);
    return { message: 'Votre mot de passe a été changé.', email };
  }
}
