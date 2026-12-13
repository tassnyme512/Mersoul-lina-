import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditEntite } from '../audit/decorators/audit.decorators.js';
import { RetraitsService } from './retraits.service.js';
import { EnregistrerRetraitDto, ListerARemettreDto } from './dto/retrait.dto.js';

/**
 * Retrait au comptoir (RET, US-05 à US-07).
 * Consultation : tous les rôles, sur leurs sites. Remise : la réceptionniste uniquement.
 */
@AuditEntite('Retrait')
@Controller('retraits')
export class RetraitsController {
  constructor(private readonly retraits: RetraitsService) {}

  /** GET /api/retraits/a-remettre?siteId=&societeId=&recherche= : courriers qui attendent leur retrait. */
  @Get('a-remettre')
  aRemettre(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: ListerARemettreDto,
  ) {
    return this.retraits.aRemettre(utilisateur, filtres);
  }

  /** GET /api/retraits/code/:code : courrier correspondant au QR code scanné (409 si déjà utilisé). */
  @Get('code/:code')
  parCode(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Param('code') code: string) {
    return this.retraits.parCode(utilisateur, code);
  }

  /** GET /api/retraits/numero/:numero : même chose, avec le numéro interne (TUN-20261213-0001). */
  @Get('numero/:numero')
  parNumero(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('numero') numero: string,
  ) {
    return this.retraits.parNumero(utilisateur, numero);
  }

  /** POST /api/retraits : enregistre la remise (signature, pièce, horodatage serveur, IP, agent). */
  @Roles(Role.RECEPTIONNISTE)
  @Post()
  enregistrer(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Body() donnees: EnregistrerRetraitDto,
    @Ip() adresseIP: string,
  ) {
    return this.retraits.enregistrer(utilisateur, donnees, adresseIP);
  }

  /** GET /api/retraits/:id : preuve de retrait. */
  @Get(':id')
  trouver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.retraits.trouver(utilisateur, id);
  }

  /** GET /api/retraits/:id/signature : l'image de la signature. */
  @Get(':id/signature')
  async signature(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const fichier = await this.retraits.lireSignature(utilisateur, id);
    return new StreamableFile(fichier.flux, { type: fichier.typeContenu, length: fichier.taille });
  }
}
