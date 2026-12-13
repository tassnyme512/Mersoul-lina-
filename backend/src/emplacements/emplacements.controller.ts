import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditEntite } from '../audit/decorators/audit.decorators.js';
import { EmplacementsService } from './emplacements.service.js';
import {
  CreerEmplacementDto,
  ListerEmplacementsDto,
  ModifierEmplacementDto,
} from './dto/emplacement.dto.js';

/**
 * Emplacements de stockage de l'accueil (ADM-01, REC-08).
 * Lecture : tout utilisateur connecté, limitée à ses sites. Écriture : super administrateur.
 */
@AuditEntite('Emplacement')
@Controller('emplacements')
export class EmplacementsController {
  constructor(private readonly emplacements: EmplacementsService) {}

  @Get()
  lister(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: ListerEmplacementsDto,
  ) {
    return this.emplacements.lister(utilisateur, filtres);
  }

  @Get(':id')
  trouver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.emplacements.trouver(utilisateur, id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  creer(@Body() donnees: CreerEmplacementDto) {
    return this.emplacements.creer(donnees);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  modifier(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() donnees: ModifierEmplacementDto,
  ) {
    return this.emplacements.modifier(utilisateur, id, donnees);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  desactiver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.emplacements.desactiver(utilisateur, id);
  }
}
