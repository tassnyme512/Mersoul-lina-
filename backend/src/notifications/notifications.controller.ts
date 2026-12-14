import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditAction, AuditEntite } from '../audit/decorators/audit.decorators.js';
import { NotificationsService } from './notifications.service.js';
import { CompteursNotificationsDto, ListerNotificationsDto } from './dto/notification.dto.js';

/**
 * Historique des notifications (NOT-03).
 * Tous les rôles connectés y ont accès, pour les courriers de leurs sites uniquement.
 */
@AuditEntite('Notification')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** GET /api/notifications?siteId=&statut=ECHEC&courrierId=&page=1 */
  @Get()
  lister(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: ListerNotificationsDto,
  ) {
    return this.notifications.lister(utilisateur, filtres);
  }

  /** GET /api/notifications/compteurs?siteId= → { echecs, enAttente } (pastille de la cloche). */
  @Get('compteurs')
  compteurs(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: CompteursNotificationsDto,
  ) {
    return this.notifications.compteurs(utilisateur, filtres);
  }

  /** POST /api/notifications/:id/renvoyer : nouvel envoi immédiat, avec une nouvelle série de 3 essais. */
  @AuditAction('RENVOI')
  @Post(':id/renvoyer')
  @HttpCode(HttpStatus.OK)
  renvoyer(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.renvoyer(utilisateur, id);
  }
}
