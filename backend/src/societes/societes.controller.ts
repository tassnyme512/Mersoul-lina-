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
import { SocietesService } from './societes.service.js';
import { CreerSocieteDto, ListerSocietesDto, ModifierSocieteDto } from './dto/societe.dto.js';

/**
 * Sociétés clientes (ADM-01).
 * Lecture : tout utilisateur connecté, limitée à ses sites. Écriture : super administrateur.
 */
@AuditEntite('Societe')
@Controller('societes')
export class SocietesController {
  constructor(private readonly societes: SocietesService) {}

  @Get()
  lister(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: ListerSocietesDto,
  ) {
    return this.societes.lister(utilisateur, filtres);
  }

  @Get(':id')
  trouver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.societes.trouver(utilisateur, id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  creer(@Body() donnees: CreerSocieteDto) {
    return this.societes.creer(donnees);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  modifier(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() donnees: ModifierSocieteDto,
  ) {
    return this.societes.modifier(utilisateur, id, donnees);
  }

  /** Désactive la société (son historique est conservé). Réactivation : PATCH avec { "actif": true }. */
  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  desactiver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.societes.desactiver(utilisateur, id);
  }
}
