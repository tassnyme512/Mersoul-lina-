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
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditEntite } from '../audit/decorators/audit.decorators.js';
import { SitesService } from './sites.service.js';
import { CreerSiteDto, ModifierSiteDto, ParametresSiteDto } from './dto/site.dto.js';

/**
 * Sites et délais de relance (ADM-01, REL-05).
 * Lecture : tout utilisateur connecté, sur ses sites. Écriture : super administrateur.
 * Le paramètre s'appelle :siteId pour que le SiteGuard vérifie l'accès automatiquement.
 */
@AuditEntite('Site')
@Controller('sites')
export class SitesController {
  constructor(private readonly sites: SitesService) {}

  @Get()
  lister(@UtilisateurCourant() utilisateur: UtilisateurConnecte) {
    return this.sites.lister(utilisateur);
  }

  @Get(':siteId')
  trouver(@Param('siteId', ParseUUIDPipe) siteId: string) {
    return this.sites.trouver(siteId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  creer(@Body() donnees: CreerSiteDto) {
    return this.sites.creer(donnees);
  }

  @Patch(':siteId')
  @Roles(Role.SUPER_ADMIN)
  modifier(@Param('siteId', ParseUUIDPipe) siteId: string, @Body() donnees: ModifierSiteDto) {
    return this.sites.modifier(siteId, donnees);
  }

  @Delete(':siteId')
  @Roles(Role.SUPER_ADMIN)
  supprimer(@Param('siteId', ParseUUIDPipe) siteId: string) {
    return this.sites.supprimer(siteId);
  }

  @Get(':siteId/parametres')
  parametres(@Param('siteId', ParseUUIDPipe) siteId: string) {
    return this.sites.parametres(siteId);
  }

  @Put(':siteId/parametres')
  @Roles(Role.SUPER_ADMIN)
  @AuditEntite('ParametreSite')
  modifierParametres(
    @Param('siteId', ParseUUIDPipe) siteId: string,
    @Body() donnees: ParametresSiteDto,
  ) {
    return this.sites.modifierParametres(siteId, donnees);
  }
}
