import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { Canal, StatutCourrier, TypeNotification } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StockageService } from '../stockage/stockage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { filtreParSites, verifierAccesSite } from '../common/acces-site/acces-site.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import type { EnregistrerRetraitDto, ListerARemettreDto } from './dto/retrait.dto.js';

/** Statuts d'un courrier qui peut être remis : validé (notifié), relancé, ou en attente de retour. */
export const STATUTS_RETIRABLES: StatutCourrier[] = ['NOTIFIE', 'RELANCE', 'A_RETOURNER'];

/** Ce que l'écran de remise a besoin de savoir sur un courrier. */
const POUR_REMISE = {
  id: true,
  numeroInterne: true,
  siteId: true,
  type: true,
  confidentialite: true,
  priorite: true,
  statut: true,
  dateReception: true,
  societe: { select: { id: true, raisonSociale: true, email: true } },
  membre: { select: { id: true, prenom: true, nom: true, email: true } },
  emplacement: { select: { code: true, libelle: true } },
  photos: { select: { id: true }, orderBy: { dateCapture: 'asc' }, take: 1 },
} as const satisfies Prisma.CourrierEntrantSelect;

type CourrierPourRemise = Prisma.CourrierEntrantGetPayload<{ select: typeof POUR_REMISE }>;

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Africa/Tunis',
});

function estConfidentiel(courrier: Pick<CourrierPourRemise, 'type' | 'confidentialite'>) {
  return courrier.type === 'DOCUMENT_CONFIDENTIEL' || courrier.confidentialite === 'CONFIDENTIEL';
}

/** Un document confidentiel ne montre pas sa photo, même à l'accueil. */
function versReponse(courrier: CourrierPourRemise) {
  return {
    ...courrier,
    confidentiel: estConfidentiel(courrier),
    photos: estConfidentiel(courrier) ? [] : courrier.photos,
  };
}

/**
 * Retrait d'un courrier au comptoir (RET-01 à RET-07, US-05 à US-07).
 * Un retrait enregistré n'est ni modifiable ni supprimable (RG-7) : la table est protégée dans la base.
 */
@Injectable()
export class RetraitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockage: StockageService,
    private readonly notifications: NotificationsService,
  ) {}

  /** QR code scanné : renvoie le courrier, ou explique pourquoi il ne peut pas être remis (RG-6). */
  async parCode(utilisateur: UtilisateurConnecte, token: string) {
    const code = await this.prisma.codeRetrait.findUnique({
      where: { token },
      select: { courrier: { select: POUR_REMISE } },
    });
    if (!code) {
      throw new NotFoundException(
        "Ce QR code n'est pas reconnu. Recherchez le courrier par son numéro.",
      );
    }
    return this.verifierRemettable(utilisateur, code.courrier);
  }

  /** Sans QR code : recherche par numéro interne (RET-01). L'identité reste vérifiée de la même façon. */
  async parNumero(utilisateur: UtilisateurConnecte, numero: string) {
    const courrier = await this.prisma.courrierEntrant.findUnique({
      where: { numeroInterne: numero.trim().toUpperCase() },
      select: POUR_REMISE,
    });
    if (!courrier) {
      throw new NotFoundException(`Aucun courrier ne porte le numéro ${numero}.`);
    }
    return this.verifierRemettable(utilisateur, courrier);
  }

  /** Courriers qui attendent leur retrait, les plus récents d'abord (comme la liste « Courriers »). */
  async aRemettre(utilisateur: UtilisateurConnecte, filtres: ListerARemettreDto) {
    const recherche = filtres.recherche?.trim();
    const courriers = await this.prisma.courrierEntrant.findMany({
      where: {
        ...filtreParSites(utilisateur),
        ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
        ...(filtres.societeId ? { societeId: filtres.societeId } : {}),
        statut: { in: STATUTS_RETIRABLES },
        retraitId: null,
        ...(recherche
          ? {
              OR: [
                { numeroInterne: { contains: recherche, mode: 'insensitive' } },
                { societe: { raisonSociale: { contains: recherche, mode: 'insensitive' } } },
                { membre: { nom: { contains: recherche, mode: 'insensitive' } } },
                { membre: { prenom: { contains: recherche, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      select: POUR_REMISE,
      orderBy: { dateReception: 'desc' },
      take: 50,
    });
    return courriers.map(versReponse);
  }

  /**
   * Enregistre la remise (RET-02 à RET-05) : vérifications, signature, horodatage serveur, adresse IP, agent.
   * Tout est enregistré ensemble, ou rien (transaction).
   */
  async enregistrer(
    utilisateur: UtilisateurConnecte,
    donnees: EnregistrerRetraitDto,
    adresseIP: string | null,
  ) {
    const courriers = await this.prisma.courrierEntrant.findMany({
      where: { id: { in: donnees.courrierIds } },
      select: { ...POUR_REMISE, retraitId: true },
    });
    if (courriers.length !== donnees.courrierIds.length) {
      throw new NotFoundException('Un des courriers est introuvable.');
    }
    for (const courrier of courriers) {
      verifierAccesSite(utilisateur, courrier.siteId);
    }

    const [premier] = courriers;
    if (courriers.some((c) => c.siteId !== premier.siteId || c.societe.id !== premier.societe.id)) {
      throw new BadRequestException(
        'Une remise ne concerne qu’une seule société : faites une remise par société.',
      );
    }
    const nonRemettables = courriers.filter(
      (c) => !STATUTS_RETIRABLES.includes(c.statut) || c.retraitId !== null,
    );
    if (nonRemettables.length > 0) {
      throw new ConflictException(
        `Ne peut pas être remis : ${nonRemettables.map((c) => c.numeroInterne).join(', ')} (déjà remis ou pas encore validé).`,
      );
    }

    // Qui retire ? Un membre de la société (destinataire ou collègue), ou une personne extérieure nommée.
    let nomRetirant: string;
    if (donnees.membreId) {
      const membre = await this.prisma.membre.findFirst({
        where: { id: donnees.membreId, societeId: premier.societe.id, actif: true },
      });
      if (!membre) {
        throw new BadRequestException("Cette personne n'est pas un membre actif de la société.");
      }
      nomRetirant = `${membre.prenom} ${membre.nom}`;
    } else {
      const nom = donnees.nomRetirant?.trim();
      if (!nom) {
        throw new BadRequestException('Indiquez le nom de la personne qui retire.');
      }
      nomRetirant = nom;
    }

    // Un courrier est retiré « par son destinataire » si c'est le membre nommé,
    // ou n'importe quel membre de la société pour un courrier adressé à toute la société.
    const parLeDestinataire = (c: CourrierPourRemise) =>
      donnees.membreId !== undefined && (c.membre === null || c.membre.id === donnees.membreId);

    // RG-5 : un document confidentiel ne peut être retiré que par le destinataire nommé.
    const confidentielsRefuses = courriers.filter(
      (c) => estConfidentiel(c) && !parLeDestinataire(c),
    );
    if (confidentielsRefuses.length > 0) {
      throw new ForbiddenException(
        `Document confidentiel : seul le destinataire nommé peut le retirer (${confidentielsRefuses
          .map((c) => c.numeroInterne)
          .join(', ')}).`,
      );
    }
    const estMandataire = courriers.some((c) => !parLeDestinataire(c));

    // RET-03 : la signature est conservée en image, dans le stockage protégé.
    const image = Buffer.from(donnees.signature.split(',')[1], 'base64');
    const SIGNATURE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    if (image.length < 200 || !image.subarray(0, 4).equals(SIGNATURE_PNG)) {
      throw new BadRequestException('La signature est vide ou illisible.');
    }
    const signatureUrl = `retraits/${randomUUID()}.png`;
    await this.stockage.enregistrer(signatureUrl, image, 'image/png');

    const { retraitId, notificationIds } = await this.prisma.$transaction(async (tx) => {
      // L'horodatage (dateHeure) est fixé par la base, jamais par le poste de l'utilisateur (RET-04).
      const retrait = await tx.retrait.create({
        data: {
          adresseIP: adresseIP ?? 'inconnue',
          signatureUrl,
          typePiece: donnees.typePiece,
          pieceDerniersCaracteres: donnees.pieceDerniersCaracteres,
          nomRetirant,
          estMandataire,
          membreId: donnees.membreId ?? null,
          agentId: utilisateur.id,
        },
      });

      // Condition dans la requête : si une autre remise a pris un de ces courriers entre-temps, on annule tout.
      const remis = await tx.courrierEntrant.updateMany({
        where: {
          id: { in: donnees.courrierIds },
          statut: { in: STATUTS_RETIRABLES },
          retraitId: null,
        },
        data: { statut: 'RETIRE', retraitId: retrait.id },
      });
      if (remis.count !== donnees.courrierIds.length) {
        throw new ConflictException(
          'Un de ces courriers vient d’être remis par ailleurs. Rechargez la page.',
        );
      }

      // RG-6 : le QR code ne sert plus.
      await tx.codeRetrait.updateMany({
        where: { courrierId: { in: donnees.courrierIds }, utilise: false },
        data: { utilise: true, dateUtilisation: retrait.dateHeure },
      });

      // RET-05 : confirmation au destinataire (un email par courrier, comme pour l'arrivée).
      const ids: string[] = [];
      for (const courrier of courriers) {
        const notification = await tx.notification.create({
          data: {
            courrierId: courrier.id,
            canal: Canal.EMAIL,
            type: TypeNotification.CONFIRMATION_RETRAIT,
            destinataireEmail: courrier.membre?.email ?? courrier.societe.email,
          },
        });
        ids.push(notification.id);
      }
      return { retraitId: retrait.id, notificationIds: ids };
    });

    for (const id of notificationIds) {
      this.notifications.envoyerEnArrierePlan(id);
    }
    return this.trouver(utilisateur, retraitId);
  }

  /** Preuve de retrait : qui, quand, quelle pièce, quels courriers, par quel agent. */
  async trouver(utilisateur: UtilisateurConnecte, id: string) {
    const retrait = await this.prisma.retrait.findUnique({
      where: { id },
      select: {
        id: true,
        dateHeure: true,
        adresseIP: true,
        typePiece: true,
        pieceDerniersCaracteres: true,
        nomRetirant: true,
        estMandataire: true,
        membre: { select: { id: true, prenom: true, nom: true } },
        agent: { select: { id: true, prenom: true, nom: true } },
        courriers: {
          select: {
            ...POUR_REMISE,
            notifications: {
              where: { type: TypeNotification.CONFIRMATION_RETRAIT },
              select: { id: true, statutEnvoi: true, destinataireEmail: true },
            },
          },
          orderBy: { numeroInterne: 'asc' },
        },
      },
    });
    if (!retrait || retrait.courriers.length === 0) {
      throw new NotFoundException('Retrait introuvable.');
    }
    const siteId = retrait.courriers[0].siteId;
    verifierAccesSite(utilisateur, siteId);
    return {
      ...retrait,
      siteId,
      courriers: retrait.courriers.map((c) => ({
        ...versReponse(c),
        notifications: c.notifications,
      })),
    };
  }

  /** Image de la signature (fichiers protégés : uniquement pour les personnes qui ont accès au site). */
  async lireSignature(utilisateur: UtilisateurConnecte, id: string) {
    await this.trouver(utilisateur, id);
    const { signatureUrl } = await this.prisma.retrait.findUniqueOrThrow({
      where: { id },
      select: { signatureUrl: true },
    });
    return this.stockage.lire(signatureUrl);
  }

  private async verifierRemettable(utilisateur: UtilisateurConnecte, courrier: CourrierPourRemise) {
    verifierAccesSite(utilisateur, courrier.siteId);
    if (courrier.statut === 'RETIRE' || courrier.statut === 'RETOURNE') {
      const retrait = await this.prisma.courrierEntrant.findUnique({
        where: { id: courrier.id },
        select: { retrait: { select: { dateHeure: true, nomRetirant: true } } },
      });
      const detail = retrait?.retrait
        ? ` le ${FORMAT_DATE.format(retrait.retrait.dateHeure)}, à ${retrait.retrait.nomRetirant}`
        : '';
      throw new ConflictException(
        courrier.statut === 'RETOURNE'
          ? `Le courrier ${courrier.numeroInterne} a été retourné à l'expéditeur.`
          : `QR code déjà utilisé : le courrier ${courrier.numeroInterne} a été remis${detail}.`,
      );
    }
    if (courrier.statut === 'RECU') {
      throw new ConflictException(
        `Le courrier ${courrier.numeroInterne} n'a pas encore été validé : validez-le avant de le remettre.`,
      );
    }
    return versReponse(courrier);
  }
}
