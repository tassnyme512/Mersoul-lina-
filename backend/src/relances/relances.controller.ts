import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditAction, AuditEntite, SansAudit } from '../audit/decorators/audit.decorators.js';
import { RelancesService } from './relances.service.js';
import { FiltreSiteDto, ReporterRetourDto } from './dto/relance.dto.js';

/**
 * Écran « Relances et non-retrait » (manager et super admin), sur leurs sites.
 * Les relances elles-mêmes partent seules chaque jour (tâche planifiée).
 */
@AuditEntite('CourrierEntrant')
@Roles(Role.MANAGER, Role.SUPER_ADMIN)
@Controller('relances')
export class RelancesController {
  constructor(private readonly relances: RelancesService) {}

  /** GET /api/relances/synthese?siteId= : les 4 étapes, la dernière exécution, les délais. */
  @Get('synthese')
  synthese(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Query() filtre: FiltreSiteDto) {
    return this.relances.synthese(utilisateur, filtre.siteId);
  }

  /** GET /api/relances/en-cours?siteId= : courriers relancés, avec leur prochaine étape. */
  @Get('en-cours')
  enCours(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Query() filtre: FiltreSiteDto) {
    return this.relances.enCours(utilisateur, filtre.siteId);
  }

  /** GET /api/relances/retours?siteId= : courriers proposés au retour (J+15). */
  @Get('retours')
  retours(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Query() filtre: FiltreSiteDto) {
    return this.relances.retours(utilisateur, filtre.siteId);
  }

  /** POST /api/relances/executer?siteId= : lance la tâche maintenant (sans attendre 06:00). */
  @SansAudit() // Le service inscrit déjà un bilan par site dans le journal.
  @Post('executer')
  @HttpCode(HttpStatus.OK)
  executer(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Query() filtre: FiltreSiteDto) {
    return this.relances.executerMaintenant(utilisateur, filtre.siteId);
  }

  /** POST /api/relances/courriers/:id/relancer : rappel immédiat au destinataire. */
  @AuditAction('RELANCE_MANUELLE')
  @Post('courriers/:id/relancer')
  @HttpCode(HttpStatus.OK)
  relancer(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.relances.relancer(utilisateur, id);
  }

  /** POST /api/relances/courriers/:id/valider-retour : le courrier est retourné à l'expéditeur (REL-04). */
  @AuditAction('VALIDATION_RETOUR')
  @Post('courriers/:id/valider-retour')
  @HttpCode(HttpStatus.OK)
  validerRetour(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.relances.validerRetour(utilisateur, id);
  }

  /** POST /api/relances/courriers/:id/reporter { jours } : garder le courrier quelques jours de plus. */
  @AuditAction('REPORT_RETOUR')
  @Post('courriers/:id/reporter')
  @HttpCode(HttpStatus.OK)
  reporter(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() donnees: ReporterRetourDto,
  ) {
    return this.relances.reporter(utilisateur, id, donnees.jours);
  }
}
