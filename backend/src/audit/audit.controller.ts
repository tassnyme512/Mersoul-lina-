import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditService } from './audit.service.js';
import { ListerAuditDto } from './dto/lister-audit.dto.js';

/** Consultation du journal d'audit (réservée aux managers et au super administrateur). */
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** GET /api/audit : les dernières actions, des plus récentes aux plus anciennes. */
  @Get()
  @Roles(Role.MANAGER, Role.SUPER_ADMIN)
  lister(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Query() filtres: ListerAuditDto) {
    return this.audit.lister(utilisateur, filtres);
  }
}
