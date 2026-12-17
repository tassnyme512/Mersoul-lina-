import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { FiltreSiteDto } from '../relances/dto/relance.dto.js';
import { TableauDeBordService } from './tableau-de-bord.service.js';

/** Tableau de bord (manager) et vue globale (super admin). */
@Roles(Role.MANAGER, Role.SUPER_ADMIN)
@Controller('tableau-de-bord')
export class TableauDeBordController {
  constructor(private readonly tableauDeBord: TableauDeBordService) {}

  /** GET /api/tableau-de-bord?siteId= : sans siteId, tous les sites de l'utilisateur. */
  @Get()
  indicateurs(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtre: FiltreSiteDto,
  ) {
    return this.tableauDeBord.indicateurs(utilisateur, filtre.siteId);
  }
}
