import { randomBytes, randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import {
  Canal,
  Confidentialite,
  StatutCourrier,
  TypeCourrier,
  TypeNotification,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { StockageService } from '../stockage/stockage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { filtreParSites, verifierAccesSite } from '../common/acces-site/acces-site.js';
import { versPrisma } from '../common/pagination/pagination.js';
import { numeroSuivant, prefixeDuJour } from './numerotation.js';
import type { CreerCourrierDto, ListerCourriersDto } from './dto/courrier.dto.js';

/** Statuts d'un courrier encore physiquement à l'accueil. */
export const STATUTS_EN_STOCK: StatutCourrier[] = ['RECU', 'NOTIFIE', 'RELANCE', 'A_RETOURNER'];

/** Photos : 5 au maximum par courrier, formats image courants. */
export const PHOTOS_MAX = 5;
export const TYPES_IMAGE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Ce que l'API renvoie pour un courrier : le courrier et un résumé de ses liens. */
const AVEC_LIENS = {
  site: { select: { id: true, code: true, nom: true } },
  societe: { select: { id: true, raisonSociale: true, typeContrat: true } },
  membre: { select: { id: true, nom: true, prenom: true, email: true } },
  emplacement: { select: { id: true, code: true, libelle: true } },
  transporteur: { select: { id: true, nom: true } },
  enregistrePar: { select: { id: true, nom: true, prenom: true } },
  photos: { select: { id: true, dateCapture: true }, orderBy: { dateCapture: 'asc' } },
  // Le retrait, une fois le courrier remis (tâche 8). Jamais la signature elle-même : elle a sa propre route.
  retrait: {
    select: {
      id: true,
      dateHeure: true,
      nomRetirant: true,
      estMandataire: true,
      typePiece: true,
      pieceDerniersCaracteres: true,
      agent: { select: { prenom: true, nom: true } },
    },
  },
} as const satisfies Prisma.CourrierEntrantInclude;

type CourrierAvecLiens = Prisma.CourrierEntrantGetPayload<{ include: typeof AVEC_LIENS }>;

/** Un courrier est confidentiel par son type OU par sa confidentialité. */
function estConfidentiel(courrier: { type: TypeCourrier; confidentialite: Confidentialite }) {
  return courrier.type === 'DOCUMENT_CONFIDENTIEL' || courrier.confidentialite === 'CONFIDENTIEL';
}

/** Règle d'affichage : un document confidentiel n'expose ni description ni photo (cahier des charges §2). */
function versReponse(courrier: CourrierAvecLiens) {
  if (estConfidentiel(courrier)) {
    return { ...courrier, description: null, photos: [] };
  }
  return courrier;
}

@Injectable()
export class CourriersEntrantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly stockage: StockageService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Enregistre un courrier arrivé à l'accueil (US-02) : statut RECU, numéro interne et date fixés par le serveur.
   * Vérifie toutes les règles avant d'écrire quoi que ce soit.
   */
  async creer(utilisateur: UtilisateurConnecte, donnees: CreerCourrierDto) {
    verifierAccesSite(utilisateur, donnees.siteId);

    // Un document confidentiel est toujours en confidentialité « confidentiel ».
    const confidentialite: Confidentialite =
      donnees.type === 'DOCUMENT_CONFIDENTIEL'
        ? 'CONFIDENTIEL'
        : (donnees.confidentialite ?? 'STANDARD');
    const numeroTracking = donnees.numeroTracking?.trim() || null;
    const description = donnees.description?.trim() || null;

    if (donnees.type === 'RECOMMANDE' && !numeroTracking) {
      throw new BadRequestException('Un recommandé exige un numéro de suivi.'); // RG-4
    }
    if (description && estConfidentiel({ type: donnees.type, confidentialite })) {
      throw new BadRequestException('Un document confidentiel ne doit pas avoir de description.');
    }

    await this.verifierLiens(donnees);

    const site = await this.prisma.site.findUniqueOrThrow({ where: { id: donnees.siteId } });
    const dateReception = new Date();
    const prefixe = prefixeDuJour(site.code, dateReception);

    // Deux réceptionnistes peuvent valider au même instant : si le numéro vient d'être pris,
    // la base refuse le doublon et on recalcule le suivant.
    for (let essai = 1; essai <= 5; essai++) {
      const dernier = await this.prisma.courrierEntrant.findFirst({
        where: { numeroInterne: { startsWith: prefixe } },
        orderBy: { numeroInterne: 'desc' },
        select: { numeroInterne: true },
      });
      try {
        const courrier = await this.prisma.courrierEntrant.create({
          data: {
            numeroInterne: numeroSuivant(prefixe, dernier?.numeroInterne ?? null),
            dateReception,
            siteId: donnees.siteId,
            type: donnees.type,
            priorite: donnees.priorite ?? 'NORMALE',
            confidentialite,
            numeroTracking,
            expediteur: donnees.expediteur?.trim() || null,
            description,
            societeId: donnees.societeId,
            membreId: donnees.membreId ?? null,
            emplacementId: donnees.emplacementId,
            transporteurId: donnees.transporteurId ?? null,
            enregistreParId: utilisateur.id,
          },
          include: AVEC_LIENS,
        });
        return versReponse(courrier);
      } catch (erreur) {
        const doublon =
          erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002';
        if (!doublon || essai === 5) throw erreur;
      }
    }
    throw new ConflictException('Impossible de générer un numéro interne. Réessayez.');
  }

  /** Vérifie que la société, le membre, l'emplacement et le transporteur sont cohérents avec le site. */
  private async verifierLiens(donnees: CreerCourrierDto) {
    const [societe, membre, emplacement, transporteur] = await Promise.all([
      this.prisma.societe.findUnique({ where: { id: donnees.societeId } }),
      donnees.membreId ? this.prisma.membre.findUnique({ where: { id: donnees.membreId } }) : null,
      this.prisma.emplacement.findUnique({
        where: { id: donnees.emplacementId },
        include: {
          _count: { select: { courriers: { where: { statut: { in: STATUTS_EN_STOCK } } } } },
        },
      }),
      donnees.transporteurId
        ? this.prisma.transporteur.findUnique({ where: { id: donnees.transporteurId } })
        : null,
    ]);

    if (!societe || !societe.actif || societe.siteId !== donnees.siteId) {
      throw new BadRequestException("La société n'existe pas sur ce site ou n'est plus active.");
    }
    if (donnees.membreId && (!membre || !membre.actif || membre.societeId !== donnees.societeId)) {
      throw new BadRequestException(
        "Le membre ne fait pas partie de cette société ou n'est plus actif.",
      );
    }
    if (!emplacement || !emplacement.actif || emplacement.siteId !== donnees.siteId) {
      throw new BadRequestException("L'emplacement n'existe pas sur ce site ou n'est plus actif.");
    }
    if (emplacement._count.courriers >= emplacement.capacite) {
      throw new ConflictException(
        `L'emplacement ${emplacement.code} est plein. Choisissez-en un autre.`,
      );
    }
    if (donnees.transporteurId && (!transporteur || !transporteur.actif)) {
      throw new BadRequestException("Le transporteur n'existe pas ou n'est plus actif.");
    }
  }

  /** Liste des courriers des sites de l'utilisateur, du plus récent au plus ancien. */
  async lister(utilisateur: UtilisateurConnecte, filtres: ListerCourriersDto) {
    const { page, taille, skip, take } = versPrisma(filtres);
    const recherche = filtres.recherche?.trim();
    const where: Prisma.CourrierEntrantWhereInput = {
      ...filtreParSites(utilisateur),
      ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
      ...(filtres.statut ? { statut: filtres.statut } : {}),
      ...(filtres.type ? { type: filtres.type } : {}),
      ...(filtres.emplacementId ? { emplacementId: filtres.emplacementId } : {}),
      ...(filtres.societeId ? { societeId: filtres.societeId } : {}),
      ...(filtres.urgents ? { priorite: 'URGENTE' } : {}),
      ...(recherche
        ? {
            OR: [
              { numeroInterne: { contains: recherche, mode: 'insensitive' } },
              { numeroTracking: { contains: recherche, mode: 'insensitive' } },
              { societe: { raisonSociale: { contains: recherche, mode: 'insensitive' } } },
              { membre: { nom: { contains: recherche, mode: 'insensitive' } } },
              { membre: { prenom: { contains: recherche, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [lignes, total] = await Promise.all([
      this.prisma.courrierEntrant.findMany({
        where,
        include: AVEC_LIENS,
        orderBy: { dateReception: 'desc' },
        skip,
        take,
      }),
      this.prisma.courrierEntrant.count({ where }),
    ]);
    return { elements: lignes.map(versReponse), total, page, taille };
  }

  /** Nombre de courriers par statut (pastilles de filtre de l'écran « Courriers »). */
  async compteurs(utilisateur: UtilisateurConnecte, siteId?: string) {
    const groupes = await this.prisma.courrierEntrant.groupBy({
      by: ['statut'],
      where: { ...filtreParSites(utilisateur), ...(siteId ? { siteId } : {}) },
      _count: { _all: true },
    });
    const parStatut = Object.fromEntries(
      Object.values(StatutCourrier).map((statut) => [statut, 0]),
    ) as Record<StatutCourrier, number>;
    for (const groupe of groupes) {
      parStatut[groupe.statut] = groupe._count._all;
    }
    const enAttente = STATUTS_EN_STOCK.reduce((somme, statut) => somme + parStatut[statut], 0);
    return { parStatut, enAttente, total: Object.values(parStatut).reduce((a, b) => a + b, 0) };
  }

  /** Un courrier, avec ses liens. Vérifie que l'utilisateur a accès à son site. */
  async trouver(utilisateur: UtilisateurConnecte, id: string) {
    return versReponse(await this.charger(utilisateur, id));
  }

  private async charger(utilisateur: UtilisateurConnecte, id: string) {
    const courrier = await this.prisma.courrierEntrant.findUniqueOrThrow({
      where: { id },
      include: AVEC_LIENS,
    });
    verifierAccesSite(utilisateur, courrier.siteId);
    return courrier;
  }

  /** Ajoute des photos de l'envoi (REC-06), seulement avant la validation et jamais pour un confidentiel. */
  async ajouterPhotos(
    utilisateur: UtilisateurConnecte,
    id: string,
    fichiers: Express.Multer.File[],
  ) {
    const courrier = await this.charger(utilisateur, id);
    if (!fichiers?.length) {
      throw new BadRequestException('Aucune photo reçue.');
    }
    if (estConfidentiel(courrier)) {
      throw new BadRequestException('Un document confidentiel ne doit pas être photographié.');
    }
    if (courrier.statut !== 'RECU') {
      throw new BadRequestException('Les photos ne peuvent être ajoutées qu’avant la validation.');
    }
    if (courrier.photos.length + fichiers.length > PHOTOS_MAX) {
      throw new BadRequestException(`${PHOTOS_MAX} photos au maximum par courrier.`);
    }
    for (const fichier of fichiers) {
      if (!TYPES_IMAGE[fichier.mimetype]) {
        throw new BadRequestException('Seules les images JPEG, PNG ou WebP sont acceptées.');
      }
    }

    for (const fichier of fichiers) {
      const cle = `courriers/${courrier.id}/${randomUUID()}.${TYPES_IMAGE[fichier.mimetype]}`;
      await this.stockage.enregistrer(cle, fichier.buffer, fichier.mimetype);
      await this.prisma.photo.create({ data: { courrierId: courrier.id, url: cle } });
    }
    return this.trouver(utilisateur, id);
  }

  /** Lit une photo depuis le stockage, après contrôle des droits. */
  async lirePhoto(utilisateur: UtilisateurConnecte, id: string, photoId: string) {
    const courrier = await this.charger(utilisateur, id);
    if (estConfidentiel(courrier)) {
      throw new BadRequestException('Un document confidentiel n’expose pas de photo.');
    }
    const photo = await this.prisma.photo.findFirstOrThrow({
      where: { id: photoId, courrierId: id },
    });
    return this.stockage.lire(photo.url);
  }

  /**
   * Validation de l'arrivée (REC-09, US-03) : le courrier passe à NOTIFIE,
   * son QR code à usage unique est créé (NOT-02) et l'email d'arrivée est mis en file d'envoi.
   * L'envoi réel de l'email sera fait par la tâche 7.
   */
  async valider(utilisateur: UtilisateurConnecte, id: string) {
    const courrier = await this.charger(utilisateur, id);
    if (courrier.statut !== 'RECU') {
      throw new BadRequestException('Ce courrier a déjà été validé.');
    }
    this.audit.memoriserAvant({ statut: courrier.statut });

    const destinataireEmail =
      courrier.membre?.email ?? (await this.emailSociete(courrier.societeId));
    const [, , notification] = await this.prisma.$transaction([
      this.prisma.courrierEntrant.update({ where: { id }, data: { statut: 'NOTIFIE' } }),
      this.prisma.codeRetrait.create({
        // 32 octets aléatoires : impossible à deviner (exigence « QR code »).
        data: { courrierId: id, token: randomBytes(32).toString('base64url') },
      }),
      this.prisma.notification.create({
        data: {
          courrierId: id,
          canal: Canal.EMAIL,
          type: TypeNotification.ARRIVEE,
          destinataireEmail,
        },
      }),
    ]);
    // L'email part tout de suite, sans faire attendre l'écran (US-03 : reçu en moins d'une minute).
    // En cas d'échec, la tâche planifiée réessaie chaque minute.
    this.notifications.envoyerEnArrierePlan(notification.id);
    return this.trouver(utilisateur, id);
  }

  private async emailSociete(societeId: string) {
    const societe = await this.prisma.societe.findUniqueOrThrow({
      where: { id: societeId },
      select: { email: true },
    });
    return societe.email;
  }

  /** Correction de la date de réception, réservée au manager et tracée (REC-02, RG-2). */
  async corrigerDate(utilisateur: UtilisateurConnecte, id: string, dateReception: Date) {
    const courrier = await this.charger(utilisateur, id);
    if (dateReception.getTime() > Date.now()) {
      throw new BadRequestException('La date de réception ne peut pas être dans le futur.');
    }
    this.audit.memoriserAvant({ dateReception: courrier.dateReception });
    await this.prisma.courrierEntrant.update({ where: { id }, data: { dateReception } });
    return this.trouver(utilisateur, id);
  }
}
