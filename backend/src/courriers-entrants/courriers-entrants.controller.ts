import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UtilisateurCourant } from '../auth/decorators/utilisateur-courant.decorator.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { AuditAction, AuditEntite } from '../audit/decorators/audit.decorators.js';
import { CourriersEntrantsService, PHOTOS_MAX } from './courriers-entrants.service.js';
import {
  CompteursDto,
  CorrigerDateDto,
  CreerCourrierDto,
  ListerCourriersDto,
} from './dto/courrier.dto.js';

/** Taille maximale d'une photo : 8 Mo. */
const TAILLE_PHOTO_MAX = 8 * 1024 * 1024;

/**
 * Courriers entrants (REC, US-02, US-03).
 * Tous les rôles connectés y ont accès, sur leurs sites uniquement.
 */
@AuditEntite('CourrierEntrant')
@Controller('courriers')
export class CourriersEntrantsController {
  constructor(private readonly courriers: CourriersEntrantsService) {}

  /** GET /api/courriers?siteId=…&statut=…&recherche=…&page=1 */
  @Get()
  lister(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() filtres: ListerCourriersDto,
  ) {
    return this.courriers.lister(utilisateur, filtres);
  }

  /** GET /api/courriers/compteurs?siteId=… : nombre de courriers par statut. */
  @Get('compteurs')
  compteurs(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Query() { siteId }: CompteursDto,
  ) {
    return this.courriers.compteurs(utilisateur, siteId);
  }

  @Get(':id')
  trouver(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.courriers.trouver(utilisateur, id);
  }

  /** POST /api/courriers : enregistre l'arrivée (statut RECU). */
  @Post()
  creer(@UtilisateurCourant() utilisateur: UtilisateurConnecte, @Body() donnees: CreerCourrierDto) {
    return this.courriers.creer(utilisateur, donnees);
  }

  /** POST /api/courriers/:id/photos (multipart/form-data, champ « photos », 5 au maximum). */
  @AuditAction('AJOUT_PHOTOS')
  @Post(':id/photos')
  @UseInterceptors(
    FilesInterceptor('photos', PHOTOS_MAX, { limits: { fileSize: TAILLE_PHOTO_MAX } }),
  )
  ajouterPhotos(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() fichiers: Express.Multer.File[],
  ) {
    return this.courriers.ajouterPhotos(utilisateur, id, fichiers);
  }

  /** GET /api/courriers/:id/photos/:photoId : l'image elle-même. */
  @Get(':id/photos/:photoId')
  async lirePhoto(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ) {
    const fichier = await this.courriers.lirePhoto(utilisateur, id, photoId);
    return new StreamableFile(fichier.flux, { type: fichier.typeContenu, length: fichier.taille });
  }

  /** POST /api/courriers/:id/valider : RECU → NOTIFIE, crée le QR code et l'email d'arrivée. */
  @AuditAction('VALIDATION')
  @Post(':id/valider')
  @HttpCode(HttpStatus.OK)
  valider(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.courriers.valider(utilisateur, id);
  }

  /** PATCH /api/courriers/:id/date-reception : correction par un manager (REC-02). */
  @Patch(':id/date-reception')
  @Roles(Role.MANAGER, Role.SUPER_ADMIN)
  corrigerDate(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { dateReception }: CorrigerDateDto,
  ) {
    return this.courriers.corrigerDate(utilisateur, id, dateReception);
  }
}
