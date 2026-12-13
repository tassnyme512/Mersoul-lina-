import type { Readable } from 'node:stream';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import QRCode from 'qrcode';
import type { Prisma } from '../generated/prisma/client.js';
import { StatutEnvoi, TypeNotification } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService, type PieceJointe } from '../mail/mail.service.js';
import { StockageService } from '../stockage/stockage.service.js';
import { filtreParSites, verifierAccesSite } from '../common/acces-site/acces-site.js';
import { versPrisma, type Page } from '../common/pagination/pagination.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { emailArrivee, emailConfirmationRetrait } from './modeles-email.js';
import type { CompteursNotificationsDto, ListerNotificationsDto } from './dto/notification.dto.js';

/** Après 3 échecs, plus de nouvel essai automatique : il faut cliquer sur « Renvoyer ». */
export const TENTATIVES_MAX = 3;

/** Une notification en attente depuis plus de 30 s a raté son envoi immédiat : la tâche planifiée la reprend. */
const DELAI_REPRISE_MS = 30_000;

const AVEC_COURRIER = {
  courrier: {
    select: {
      id: true,
      numeroInterne: true,
      siteId: true,
      type: true,
      societe: { select: { raisonSociale: true } },
      membre: { select: { prenom: true, nom: true } },
    },
  },
} satisfies Prisma.NotificationInclude;

/**
 * Notifications aux destinataires (NOT-01 à NOT-03).
 * Chaque notification est une ligne de la table `notifications` : c'est l'historique demandé (NOT-03).
 * Cycle : EN_ATTENTE → ENVOYE, ou ECHEC (nouvel essai automatique chaque minute, 3 essais au plus).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly stockage: StockageService,
  ) {}

  /**
   * Envoie une notification et enregistre le résultat. Ne lève jamais d'erreur :
   * un échec est inscrit dans la ligne (statut ECHEC + message) et sera réessayé.
   * Renvoie true si l'email est parti.
   */
  async envoyer(notificationId: string): Promise<boolean> {
    // « Réserver » la notification : si deux envois se lancent en même temps
    // (envoi immédiat + tâche planifiée), un seul passe cette étape.
    const actuelle = await this.prisma.notification.findUnique({ where: { id: notificationId } });
    if (!actuelle || actuelle.statutEnvoi === StatutEnvoi.ENVOYE) return false;
    const reservee = await this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        tentatives: actuelle.tentatives,
        statutEnvoi: { not: 'ENVOYE' },
      },
      data: { tentatives: { increment: 1 }, dateEnvoi: new Date() },
    });
    if (reservee.count === 0) return false;

    try {
      await this.mail.envoyer(await this.construire(notificationId));
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { statutEnvoi: StatutEnvoi.ENVOYE, erreur: null, dateEnvoi: new Date() },
      });
      return true;
    } catch (erreur) {
      const message = erreur instanceof Error ? erreur.message : String(erreur);
      this.logger.warn(`Échec de l'envoi de la notification ${notificationId} : ${message}`);
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { statutEnvoi: StatutEnvoi.ECHEC, erreur: message.slice(0, 500) },
      });
      return false;
    }
  }

  /** Lance l'envoi sans attendre : la réponse HTTP n'attend pas le serveur d'emails. */
  envoyerEnArrierePlan(notificationId: string): void {
    void this.envoyer(notificationId);
  }

  /**
   * Toutes les minutes : nouvel essai des envois ratés.
   * Garantit le délai « email reçu en moins d'une minute » (US-03) même après une panne passagère.
   */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'reprise-notifications' })
  async reprendre(): Promise<number> {
    const aReprendre = await this.prisma.notification.findMany({
      where: {
        canal: 'EMAIL',
        tentatives: { lt: TENTATIVES_MAX },
        OR: [
          { statutEnvoi: StatutEnvoi.ECHEC },
          {
            statutEnvoi: StatutEnvoi.EN_ATTENTE,
            dateEnvoi: { lt: new Date(Date.now() - DELAI_REPRISE_MS) },
          },
        ],
      },
      select: { id: true },
      orderBy: { dateEnvoi: 'asc' },
      take: 20,
    });
    let envoyees = 0;
    for (const { id } of aReprendre) {
      if (await this.envoyer(id)) envoyees++;
    }
    return envoyees;
  }

  /** Renvoi manuel depuis l'écran « Notifications » (après 3 échecs, ou si le destinataire ne l'a pas reçu). */
  async renvoyer(utilisateur: UtilisateurConnecte, id: string) {
    const notification = await this.charger(utilisateur, id);
    if (notification.courrier) {
      const statut = await this.statutCourrier(notification.courrier.id);
      // L'avis d'arrivée n'a de sens que tant que le courrier attend ; la confirmation, une fois remis.
      const pertinent =
        notification.type === TypeNotification.CONFIRMATION_RETRAIT
          ? statut === 'RETIRE'
          : ['NOTIFIE', 'RELANCE', 'A_RETOURNER'].includes(statut);
      if (!pertinent) {
        throw new BadRequestException(
          "Cet email n'est plus d'actualité pour ce courrier : rien à renvoyer.",
        );
      }
    }
    // On repart d'une nouvelle série d'essais.
    await this.prisma.notification.update({
      where: { id },
      data: { statutEnvoi: StatutEnvoi.EN_ATTENTE, tentatives: 0, erreur: null },
    });
    await this.envoyer(id);
    return this.trouver(utilisateur, id);
  }

  /** Historique des notifications (NOT-03), limité aux sites de l'utilisateur. */
  async lister(
    utilisateur: UtilisateurConnecte,
    filtres: ListerNotificationsDto,
  ): Promise<Page<unknown>> {
    const { page, taille, skip, take } = versPrisma(filtres);
    const where: Prisma.NotificationWhereInput = {
      courrier: {
        ...filtreParSites(utilisateur),
        ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
      },
      ...(filtres.courrierId ? { courrierId: filtres.courrierId } : {}),
      ...(filtres.statut ? { statutEnvoi: filtres.statut } : {}),
      ...(filtres.type ? { type: filtres.type } : {}),
    };
    const [elements, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        include: AVEC_COURRIER,
        orderBy: { dateEnvoi: 'desc' },
        skip,
        take,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { elements, total, page, taille };
  }

  /** Nombre d'envois en échec et en attente : pastille de la cloche dans la barre de navigation. */
  async compteurs(utilisateur: UtilisateurConnecte, filtres: CompteursNotificationsDto) {
    const courrier = {
      ...filtreParSites(utilisateur),
      ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
    };
    const [echecs, enAttente] = await Promise.all([
      this.prisma.notification.count({ where: { courrier, statutEnvoi: StatutEnvoi.ECHEC } }),
      this.prisma.notification.count({ where: { courrier, statutEnvoi: StatutEnvoi.EN_ATTENTE } }),
    ]);
    return { echecs, enAttente };
  }

  async trouver(utilisateur: UtilisateurConnecte, id: string) {
    await this.charger(utilisateur, id);
    return this.prisma.notification.findUniqueOrThrow({ where: { id }, include: AVEC_COURRIER });
  }

  private async charger(utilisateur: UtilisateurConnecte, id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      include: { courrier: { select: { id: true, siteId: true } } },
    });
    if (!notification || !notification.courrier) {
      throw new NotFoundException('Notification introuvable.');
    }
    verifierAccesSite(utilisateur, notification.courrier.siteId);
    return notification;
  }

  private async statutCourrier(courrierId: string) {
    const { statut } = await this.prisma.courrierEntrant.findUniqueOrThrow({
      where: { id: courrierId },
      select: { statut: true },
    });
    return statut;
  }

  /** Prépare l'email d'une notification : texte, QR code et photos. */
  private async construire(notificationId: string) {
    const notification = await this.prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
      include: {
        courrier: {
          include: {
            site: true,
            societe: { select: { raisonSociale: true } },
            membre: { select: { prenom: true } },
            transporteur: { select: { nom: true } },
            codeRetrait: true,
            photos: { orderBy: { dateCapture: 'asc' } },
          },
        },
      },
    });
    const courrier = notification.courrier;
    if (!courrier) {
      throw new Error("Cette notification n'est liée à aucun courrier.");
    }
    if (notification.type === TypeNotification.CONFIRMATION_RETRAIT) {
      return {
        a: notification.destinataireEmail,
        ...(await this.contenuConfirmation(courrier.id)),
      };
    }
    if (notification.type !== TypeNotification.ARRIVEE) {
      // Les relances (tâche 9) auront leur propre modèle.
      throw new Error(`Modèle d'email non disponible pour le type ${notification.type}.`);
    }
    if (!courrier.codeRetrait) {
      throw new Error("Ce courrier n'a pas de code de retrait.");
    }

    const confidentiel =
      courrier.type === 'DOCUMENT_CONFIDENTIEL' || courrier.confidentialite === 'CONFIDENTIEL';

    // Le QR code contient le code de retrait : 32 octets aléatoires, impossible à deviner (NOT-02).
    const qr = await QRCode.toBuffer(courrier.codeRetrait.token, {
      type: 'png',
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    const piecesJointes: PieceJointe[] = [
      {
        nomFichier: `qr-${courrier.numeroInterne}.png`,
        contenu: qr,
        typeContenu: 'image/png',
        cid: 'qr-retrait',
      },
    ];

    // Photos jointes, sauf pour un document confidentiel (NOT-01).
    const cidPhotos: string[] = [];
    if (!confidentiel) {
      for (const [index, photo] of courrier.photos.entries()) {
        const cid = `photo-${index + 1}`;
        try {
          const fichier = await this.stockage.lire(photo.url);
          const extension = photo.url.split('.').pop() ?? 'jpg';
          piecesJointes.push({
            nomFichier: `photo-${index + 1}.${extension}`,
            contenu: await versBuffer(fichier.flux),
            typeContenu: fichier.typeContenu,
            cid,
          });
          cidPhotos.push(cid);
        } catch (erreur) {
          // Une photo illisible ne doit pas bloquer l'email : il part sans elle (le QR code compte plus).
          this.logger.warn(
            `Photo ${photo.url} non jointe à l'email du courrier ${courrier.numeroInterne} : ${(erreur as Error).message}`,
          );
        }
      }
    }

    const contenu = emailArrivee({
      salutation: courrier.membre?.prenom ?? courrier.societe.raisonSociale,
      pourLaSociete: courrier.membre ? null : courrier.societe.raisonSociale,
      type: courrier.type,
      urgent: courrier.priorite === 'URGENTE',
      confidentiel,
      numeroInterne: courrier.numeroInterne,
      dateReception: courrier.dateReception,
      transporteur: courrier.transporteur?.nom ?? null,
      expediteur: confidentiel ? null : courrier.expediteur,
      site: courrier.site,
      cidQr: 'qr-retrait',
      cidPhotos,
    });
    return { a: notification.destinataireEmail, ...contenu, piecesJointes };
  }

  /** Contenu de l'email de confirmation de retrait (pas de QR code ni de photo). */
  private async contenuConfirmation(courrierId: string) {
    const courrier = await this.prisma.courrierEntrant.findUniqueOrThrow({
      where: { id: courrierId },
      select: {
        numeroInterne: true,
        type: true,
        site: { select: { nom: true } },
        societe: { select: { raisonSociale: true } },
        membre: { select: { prenom: true } },
        retrait: {
          select: {
            dateHeure: true,
            nomRetirant: true,
            estMandataire: true,
            typePiece: true,
            pieceDerniersCaracteres: true,
            agent: { select: { prenom: true, nom: true } },
          },
        },
      },
    });
    const retrait = courrier.retrait;
    if (!retrait) {
      throw new Error("Ce courrier n'a pas de retrait enregistré.");
    }
    return emailConfirmationRetrait({
      salutation: courrier.membre?.prenom ?? courrier.societe.raisonSociale,
      type: courrier.type,
      numeroInterne: courrier.numeroInterne,
      nomRetirant: retrait.nomRetirant,
      estMandataire: retrait.estMandataire,
      agent: `${retrait.agent.prenom} ${retrait.agent.nom}`,
      typePiece: retrait.typePiece,
      pieceDerniersCaracteres: retrait.pieceDerniersCaracteres,
      dateHeure: retrait.dateHeure,
      siteNom: courrier.site.nom,
    });
  }
}

async function versBuffer(flux: Readable): Promise<Buffer> {
  const morceaux: Buffer[] = [];
  for await (const morceau of flux) {
    morceaux.push(Buffer.isBuffer(morceau) ? morceau : Buffer.from(morceau));
  }
  return Buffer.concat(morceaux);
}
