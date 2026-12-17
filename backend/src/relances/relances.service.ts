import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Prisma } from '../generated/prisma/client.js';
import { Canal, StatutCourrier, TypeNotification } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { verifierAccesSite } from '../common/acces-site/acces-site.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { dateEcheance, joursCalendaires } from './calendrier.js';

/** Courriers que la tâche planifiée suit : validés ou déjà relancés, pas encore retirés (RG-3). */
const STATUTS_SUIVIS: StatutCourrier[] = ['NOTIFIE', 'RELANCE'];
/** Courriers qui attendent encore leur retrait (y compris ceux proposés au retour). */
const STATUTS_EN_ATTENTE: StatutCourrier[] = ['NOTIFIE', 'RELANCE', 'A_RETOURNER'];

const TYPES_RELANCE: TypeNotification[] = ['RELANCE_1', 'RELANCE_2', 'ALERTE_MANAGER'];

/** Délais par défaut (cahier des charges) si un site n'a pas encore de paramètres. */
const DELAIS_PAR_DEFAUT = {
  delaiRelance1: 3,
  delaiRelance2: 7,
  delaiAlerteManager: 10,
  delaiRetour: 15,
};
type Delais = typeof DELAIS_PAR_DEFAUT;

/** Heure de la tâche quotidienne, à Tunis. */
export const HEURE_EXECUTION = 6;
export const ACTION_AUDIT = 'TACHE_RELANCES';

export interface BilanSite {
  siteId: string;
  code: string;
  relances1: number;
  relances2: number;
  alertes: number;
  retours: number;
}

const POUR_LISTE = {
  id: true,
  numeroInterne: true,
  siteId: true,
  type: true,
  statut: true,
  dateReception: true,
  retourReporteAu: true,
  societe: { select: { id: true, raisonSociale: true } },
  membre: { select: { id: true, prenom: true, nom: true } },
  emplacement: { select: { code: true } },
  notifications: {
    where: { type: { in: TYPES_RELANCE } },
    select: { type: true, dateEnvoi: true, statutEnvoi: true },
    orderBy: { dateEnvoi: 'asc' },
  },
} as const satisfies Prisma.CourrierEntrantSelect;

type CourrierSuivi = Prisma.CourrierEntrantGetPayload<{ select: typeof POUR_LISTE }>;

/** Où en est ce courrier dans le circuit des relances ? */
function etape(
  courrier: CourrierSuivi,
): 'RELANCE_1' | 'RELANCE_2' | 'ALERTE' | 'A_RETOURNER' | null {
  if (courrier.statut === 'A_RETOURNER') return 'A_RETOURNER';
  const types = new Set(courrier.notifications.map((n) => n.type));
  if (types.has('ALERTE_MANAGER')) return 'ALERTE';
  if (types.has('RELANCE_2')) return 'RELANCE_2';
  if (types.has('RELANCE_1')) return 'RELANCE_1';
  return null;
}

/**
 * Relances automatiques (REL-01 à REL-05, US-08).
 * Chaque jour à 06:00 (heure de Tunis), pour chaque courrier validé et non retiré :
 * relance à J+3 et J+7, alerte au manager à J+10, proposition de retour à J+15.
 * Les délais viennent des paramètres du site (REL-05).
 */
@Injectable()
export class RelancesService {
  private readonly logger = new Logger(RelancesService.name);
  private executionEnCours = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** La tâche planifiée (REL-01). */
  @Cron(`0 ${HEURE_EXECUTION} * * *`, { name: 'relances-quotidiennes', timeZone: 'Africa/Tunis' })
  async executerChaqueJour() {
    const bilans = await this.executer(null, null);
    this.logger.log(`Relances du jour : ${JSON.stringify(bilans)}`);
  }

  /**
   * Passe sur les courriers en attente et applique les délais.
   * @param siteIds sites à traiter (null : tous les sites)
   * @param utilisateurId qui l'a lancée à la main (null : la tâche planifiée)
   */
  async executer(siteIds: string[] | null, utilisateurId: string | null): Promise<BilanSite[]> {
    // Deux exécutions en même temps enverraient deux fois les mêmes relances.
    if (this.executionEnCours) {
      throw new ConflictException(
        'Les relances sont déjà en cours de traitement. Réessayez dans un instant.',
      );
    }
    this.executionEnCours = true;
    try {
      const sites = await this.prisma.site.findMany({
        where: siteIds ? { id: { in: siteIds } } : {},
        include: { parametres: true },
        orderBy: { code: 'asc' },
      });
      // Identifiant du passage : pour additionner ensuite les bilans de ses sites, et seulement eux.
      const passage = randomUUID();
      const bilans: BilanSite[] = [];
      for (const site of sites) {
        bilans.push(
          await this.executerSurSite(
            site.id,
            site.code,
            site.parametres ?? DELAIS_PAR_DEFAUT,
            utilisateurId,
            passage,
          ),
        );
      }
      return bilans;
    } finally {
      this.executionEnCours = false;
    }
  }

  private async executerSurSite(
    siteId: string,
    code: string,
    delais: Delais,
    utilisateurId: string | null,
    passage: string,
  ): Promise<BilanSite> {
    const maintenant = new Date();
    const bilan: BilanSite = { siteId, code, relances1: 0, relances2: 0, alertes: 0, retours: 0 };
    const numerosRetour: string[] = [];
    const aEnvoyer: string[] = [];

    const [courriers, managers] = await Promise.all([
      this.prisma.courrierEntrant.findMany({
        where: { siteId, statut: { in: STATUTS_SUIVIS }, retraitId: null },
        select: {
          ...POUR_LISTE,
          membre: { select: { id: true, prenom: true, nom: true, email: true } },
          societe: { select: { id: true, raisonSociale: true, email: true } },
        },
      }),
      this.prisma.utilisateur.findMany({
        where: { role: 'MANAGER', actif: true, sites: { some: { id: siteId } } },
        select: { email: true },
      }),
    ]);

    for (const courrier of courriers) {
      const jours = joursCalendaires(courrier.dateReception, maintenant);
      const types = new Set(courrier.notifications.map((n) => n.type));

      // J+15 : retour proposé au manager (sauf s'il a choisi de garder le courrier quelques jours de plus).
      const reporte = courrier.retourReporteAu && courrier.retourReporteAu > maintenant;
      if (jours >= delais.delaiRetour && !reporte) {
        const passe = await this.prisma.courrierEntrant.updateMany({
          where: { id: courrier.id, statut: { in: STATUTS_SUIVIS }, retraitId: null },
          data: { statut: 'A_RETOURNER', retourReporteAu: null },
        });
        if (passe.count === 1) {
          bilan.retours++;
          numerosRetour.push(courrier.numeroInterne);
        }
        continue;
      }

      // J+10 : alerte à chaque manager du site, une seule fois par courrier.
      if (
        jours >= delais.delaiAlerteManager &&
        !types.has('ALERTE_MANAGER') &&
        managers.length > 0
      ) {
        for (const manager of managers) {
          aEnvoyer.push(
            await this.creerNotification(
              courrier.id,
              TypeNotification.ALERTE_MANAGER,
              manager.email,
            ),
          );
        }
        bilan.alertes++;
      }

      // J+7 puis J+3 : une seule relance par jour, la plus avancée qui manque
      // (si la tâche n'a pas tourné pendant quelques jours, on n'envoie pas deux emails d'un coup).
      const emailDestinataire = courrier.membre?.email ?? courrier.societe.email;
      let relance: TypeNotification | null = null;
      if (jours >= delais.delaiRelance2 && !types.has('RELANCE_2'))
        relance = TypeNotification.RELANCE_2;
      else if (jours >= delais.delaiRelance1 && !types.has('RELANCE_1') && !types.has('RELANCE_2'))
        relance = TypeNotification.RELANCE_1;
      if (relance) {
        aEnvoyer.push(await this.creerNotification(courrier.id, relance, emailDestinataire));
        await this.prisma.courrierEntrant.update({
          where: { id: courrier.id },
          data: { statut: 'RELANCE' },
        });
        if (relance === TypeNotification.RELANCE_1) bilan.relances1++;
        else bilan.relances2++;
      }
    }

    for (const id of aEnvoyer) {
      this.notifications.envoyerEnArrierePlan(id);
    }

    // RG-2 : les changements faits par le système sont tracés, comme ceux des personnes.
    await this.audit.enregistrer({
      action: ACTION_AUDIT,
      entite: 'Site',
      entiteId: siteId,
      siteId,
      utilisateurId,
      valeursApres: {
        passage,
        declenchement: utilisateurId ? 'MANUEL' : 'PLANIFIE',
        relances1: bilan.relances1,
        relances2: bilan.relances2,
        alertes: bilan.alertes,
        retours: bilan.retours,
        courriersARetourner: numerosRetour,
      },
    });
    return bilan;
  }

  private async creerNotification(
    courrierId: string,
    type: TypeNotification,
    destinataireEmail: string,
  ) {
    const notification = await this.prisma.notification.create({
      data: { courrierId, canal: Canal.EMAIL, type, destinataireEmail },
    });
    return notification.id;
  }

  /** Les sites sur lesquels porte la demande (un site précis, ou tous ceux de l'utilisateur). */
  private async sitesDemandes(
    utilisateur: UtilisateurConnecte,
    siteId?: string,
  ): Promise<string[]> {
    if (siteId) {
      verifierAccesSite(utilisateur, siteId);
      return [siteId];
    }
    const sites = await this.prisma.site.findMany({
      where: utilisateur.role === 'SUPER_ADMIN' ? {} : { id: { in: utilisateur.siteIds } },
      select: { id: true },
    });
    return sites.map((s) => s.id);
  }

  private async delaisDesSites(siteIds: string[]): Promise<Map<string, Delais>> {
    const parametres = await this.prisma.parametreSite.findMany({
      where: { siteId: { in: siteIds } },
    });
    const delais = new Map<string, Delais>(siteIds.map((id) => [id, DELAIS_PAR_DEFAUT]));
    for (const p of parametres) delais.set(p.siteId, p);
    return delais;
  }

  /** Exécution manuelle (bouton « Lancer maintenant ») sur les sites de l'utilisateur. */
  async executerMaintenant(utilisateur: UtilisateurConnecte, siteId?: string) {
    return this.executer(await this.sitesDemandes(utilisateur, siteId), utilisateur.id);
  }

  /** Les 4 cartes de l'écran, la dernière exécution et les délais. */
  async synthese(utilisateur: UtilisateurConnecte, siteId?: string) {
    const siteIds = await this.sitesDemandes(utilisateur, siteId);
    const courriers = await this.prisma.courrierEntrant.findMany({
      where: { siteId: { in: siteIds }, statut: { in: STATUTS_EN_ATTENTE }, retraitId: null },
      select: POUR_LISTE,
    });
    const etapes = { relance1: 0, relance2: 0, alerte: 0, aRetourner: 0 };
    for (const courrier of courriers) {
      const e = etape(courrier);
      if (e === 'RELANCE_1') etapes.relance1++;
      else if (e === 'RELANCE_2') etapes.relance2++;
      else if (e === 'ALERTE') etapes.alerte++;
      else if (e === 'A_RETOURNER') etapes.aRetourner++;
    }

    const derniereExecution = await this.derniereExecution(siteIds);

    const delais =
      siteIds.length === 1 ? (await this.delaisDesSites(siteIds)).get(siteIds[0])! : null;
    return {
      etapes,
      derniereExecution,
      prochaineExecution: prochaineExecution(),
      heureExecution: HEURE_EXECUTION,
      delais: delais && {
        delaiRelance1: delais.delaiRelance1,
        delaiRelance2: delais.delaiRelance2,
        delaiAlerteManager: delais.delaiAlerteManager,
        delaiRetour: delais.delaiRetour,
      },
    };
  }

  /** Dernière exécution sur ces sites : on additionne les bilans des sites traités lors du même passage. */
  async derniereExecution(siteIds: string[]) {
    const derniere = await this.prisma.journalAudit.findFirst({
      where: { action: ACTION_AUDIT, siteId: { in: siteIds } },
      orderBy: { dateHeure: 'desc' },
    });
    if (!derniere) return null;

    const passage = (derniere.valeursApres as Record<string, unknown> | null)?.passage;
    const memePassage = passage
      ? await this.prisma.journalAudit.findMany({
          where: {
            action: ACTION_AUDIT,
            siteId: { in: siteIds },
            valeursApres: { path: ['passage'], equals: passage as string },
          },
        })
      : [derniere];
    const total = { relances: 0, alertes: 0, retours: 0 };
    for (const entree of memePassage) {
      const v = (entree.valeursApres ?? {}) as Record<string, number>;
      total.relances += (v.relances1 ?? 0) + (v.relances2 ?? 0);
      total.alertes += v.alertes ?? 0;
      total.retours += v.retours ?? 0;
    }
    const valeurs = (derniere.valeursApres ?? {}) as Record<string, unknown>;
    return {
      date: derniere.dateHeure,
      manuelle: valeurs.declenchement === 'MANUEL',
      ...total,
    };
  }

  /** « Relances en cours » : courriers relancés au moins une fois, avec la prochaine étape. */
  async enCours(utilisateur: UtilisateurConnecte, siteId?: string) {
    const siteIds = await this.sitesDemandes(utilisateur, siteId);
    const [courriers, delais] = await Promise.all([
      this.prisma.courrierEntrant.findMany({
        where: {
          siteId: { in: siteIds },
          statut: { in: STATUTS_SUIVIS },
          retraitId: null,
          notifications: { some: { type: { in: TYPES_RELANCE } } },
        },
        select: POUR_LISTE,
        orderBy: { dateReception: 'asc' },
        take: 200,
      }),
      this.delaisDesSites(siteIds),
    ]);
    return courriers.map((courrier) => {
      const d = delais.get(courrier.siteId)!;
      const e = etape(courrier);
      const derniere = courrier.notifications.at(-1) ?? null;
      const prochaine =
        e === 'RELANCE_1'
          ? {
              libelle: `J+${d.delaiRelance2}`,
              date: dateEcheance(courrier.dateReception, d.delaiRelance2),
            }
          : e === 'RELANCE_2'
            ? {
                libelle: `Alerte J+${d.delaiAlerteManager}`,
                date: dateEcheance(courrier.dateReception, d.delaiAlerteManager),
              }
            : courrier.retourReporteAu
              ? {
                  libelle: 'Retour reporté',
                  date: courrier.retourReporteAu.toISOString().slice(0, 10),
                }
              : {
                  libelle: `Retour J+${d.delaiRetour}`,
                  date: dateEcheance(courrier.dateReception, d.delaiRetour),
                };
      return {
        ...courrier,
        jours: joursCalendaires(courrier.dateReception),
        etape: e,
        derniereAction: derniere && { type: derniere.type, date: derniere.dateEnvoi },
        prochaineEtape: prochaine,
      };
    });
  }

  /** « Retours à valider » : courriers à J+15 et plus, en attente de la décision du manager (REL-04). */
  async retours(utilisateur: UtilisateurConnecte, siteId?: string) {
    const siteIds = await this.sitesDemandes(utilisateur, siteId);
    const courriers = await this.prisma.courrierEntrant.findMany({
      where: { siteId: { in: siteIds }, statut: 'A_RETOURNER', retraitId: null },
      select: POUR_LISTE,
      orderBy: { dateReception: 'asc' },
    });
    return courriers.map((courrier) => ({
      ...courrier,
      jours: joursCalendaires(courrier.dateReception),
      relances: courrier.notifications.filter((n) => n.type !== 'ALERTE_MANAGER').length,
      alerte: courrier.notifications.some((n) => n.type === 'ALERTE_MANAGER'),
    }));
  }

  /** Bouton « Relancer » : un rappel immédiat au destinataire, en plus du calendrier automatique. */
  async relancer(utilisateur: UtilisateurConnecte, courrierId: string) {
    const courrier = await this.chargerEnAttente(utilisateur, courrierId);
    const dejaRelance = courrier.notifications.some((n) => n.type === 'RELANCE_1');
    const id = await this.creerNotification(
      courrierId,
      dejaRelance ? TypeNotification.RELANCE_2 : TypeNotification.RELANCE_1,
      courrier.membre?.email ?? courrier.societe.email,
    );
    if (courrier.statut === 'NOTIFIE') {
      await this.prisma.courrierEntrant.update({
        where: { id: courrierId },
        data: { statut: 'RELANCE' },
      });
    }
    await this.notifications.envoyer(id);
    return this.notifications.trouver(utilisateur, id);
  }

  /** « Valider le retour » (REL-04) : le courrier part chez l'expéditeur. Il ne peut plus être retiré. */
  async validerRetour(utilisateur: UtilisateurConnecte, courrierId: string) {
    const courrier = await this.chargerEnAttente(utilisateur, courrierId);
    if (courrier.statut !== 'A_RETOURNER') {
      throw new BadRequestException("Ce courrier n'est pas proposé au retour.");
    }
    this.audit.memoriserAvant({ statut: courrier.statut });
    await this.prisma.$transaction([
      this.prisma.courrierEntrant.update({
        where: { id: courrierId },
        data: { statut: 'RETOURNE' },
      }),
      // Le QR code ne sert plus.
      this.prisma.codeRetrait.updateMany({
        where: { courrierId, utilise: false },
        data: { utilise: true, dateUtilisation: new Date() },
      }),
    ]);
    return {
      id: courrierId,
      siteId: courrier.siteId,
      numeroInterne: courrier.numeroInterne,
      statut: 'RETOURNE',
    };
  }

  /** « Garder N jours de plus » : le courrier redevient « relancé » ; le retour sera reproposé à cette date. */
  async reporter(utilisateur: UtilisateurConnecte, courrierId: string, jours: number) {
    const courrier = await this.chargerEnAttente(utilisateur, courrierId);
    if (courrier.statut !== 'A_RETOURNER') {
      throw new BadRequestException("Ce courrier n'est pas proposé au retour.");
    }
    this.audit.memoriserAvant({
      statut: courrier.statut,
      retourReporteAu: courrier.retourReporteAu,
    });
    const jusquAu = new Date(Date.now() + jours * 24 * 60 * 60 * 1000);
    await this.prisma.courrierEntrant.update({
      where: { id: courrierId },
      data: { statut: 'RELANCE', retourReporteAu: jusquAu },
    });
    return {
      id: courrierId,
      siteId: courrier.siteId,
      numeroInterne: courrier.numeroInterne,
      statut: 'RELANCE',
      retourReporteAu: jusquAu,
    };
  }

  private async chargerEnAttente(utilisateur: UtilisateurConnecte, courrierId: string) {
    const courrier = await this.prisma.courrierEntrant.findUnique({
      where: { id: courrierId },
      select: {
        ...POUR_LISTE,
        membre: { select: { id: true, prenom: true, nom: true, email: true } },
        societe: { select: { id: true, raisonSociale: true, email: true } },
      },
    });
    if (!courrier) throw new NotFoundException('Courrier introuvable.');
    verifierAccesSite(utilisateur, courrier.siteId);
    if (!STATUTS_EN_ATTENTE.includes(courrier.statut)) {
      throw new BadRequestException(
        `Le courrier ${courrier.numeroInterne} n'attend plus de retrait.`,
      );
    }
    return courrier;
  }
}

/** Prochaine exécution : aujourd'hui à 06:00 (Tunis) si elle n'est pas passée, sinon demain. */
export function prochaineExecution(maintenant: Date = new Date()): Date {
  // Tunis est en UTC+1 toute l'année (pas d'heure d'été) : 06:00 à Tunis = 05:00 UTC.
  const prochaine = new Date(maintenant);
  prochaine.setUTCHours(HEURE_EXECUTION - 1, 0, 0, 0);
  if (prochaine <= maintenant) prochaine.setUTCDate(prochaine.getUTCDate() + 1);
  return prochaine;
}
