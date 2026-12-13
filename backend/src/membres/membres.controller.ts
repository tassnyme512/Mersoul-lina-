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
import { MembresService } from './membres.service.js';
import { CreerMembreDto, ListerMembresDto, ModifierMembreDto } from './dto/membre.dto.js';

/**
 * Membres des sociétés, destinataires des courriers (ADM-01).
 * Lecture : tout utilisateur connecté, limitée à ses sites. Écriture : super administrateur.
 */
@AuditEntite('Membre')
@Controller('membres')
export class MembresController {
  constructor(private readonly membres: MembresService) {}

  @Get()
  lister(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: ListerMembresDto,
  ) {
    return this.membres.lister(utilisateur, filtres);
  }

  @Get(':id')
  trouver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.membres.trouver(utilisateur, id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  creer(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Body() donnees: CreerMembreDto) {
    return this.membres.creer(utilisateur, donnees);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  modifier(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() donnees: ModifierMembreDto,
  ) {
    return this.membres.modifier(utilisateur, id, donnees);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  desactiver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.membres.desactiver(utilisateur, id);
  }
}
