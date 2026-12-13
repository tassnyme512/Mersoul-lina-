import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditEntite } from '../audit/decorators/audit.decorators.js';
import { UtilisateursService } from './utilisateurs.service.js';
import {
  ChangerMotDePasseDto,
  CreerUtilisateurDto,
  ListerUtilisateursDto,
  ModifierUtilisateurDto,
} from './dto/utilisateur.dto.js';

/**
 * Comptes du personnel (ADM-01). Entièrement réservé au super administrateur.
 * Le mot de passe n'apparaît jamais dans les réponses ni dans le journal d'audit.
 */
@AuditEntite('Utilisateur')
@Roles(Role.SUPER_ADMIN)
@Controller('utilisateurs')
export class UtilisateursController {
  constructor(private readonly utilisateurs: UtilisateursService) {}

  @Get()
  lister(@Query() filtres: ListerUtilisateursDto) {
    return this.utilisateurs.lister(filtres);
  }

  @Get(':id')
  trouver(@Param('id', ParseUUIDPipe) id: string) {
    return this.utilisateurs.trouver(id);
  }

  @Post()
  creer(@Body() donnees: CreerUtilisateurDto) {
    return this.utilisateurs.creer(donnees);
  }

  @Patch(':id')
  modifier(
    @UtilisateurCourant() auteur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() donnees: ModifierUtilisateurDto,
  ) {
    return this.utilisateurs.modifier(auteur, id, donnees);
  }

  @Put(':id/mot-de-passe')
  changerMotDePasse(@Param('id', ParseUUIDPipe) id: string, @Body() donnees: ChangerMotDePasseDto) {
    return this.utilisateurs.changerMotDePasse(id, donnees);
  }

  @Delete(':id')
  desactiver(
    @UtilisateurCourant() auteur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.utilisateurs.desactiver(auteur, id);
  }
}
