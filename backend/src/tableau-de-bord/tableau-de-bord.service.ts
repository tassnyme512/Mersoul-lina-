import { Injectable } from '@nestjs/common';
import { StatutCourrier } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { verifierAccesSite } from '../common/acces-site/acces-site.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { RelancesService } from '../relances/relances.service.js';
import { dateTunis, joursCalendaires } from '../relances/calendrier.js';

const JOUR_MS = 24 * 60 * 60 * 1000;
const HEURE_MS = 60 * 60 * 1000;

/** Un courrier « en attente » est encore à l'accueil : reçu, notifié, relancé ou proposé au retour. */
const STATUTS_EN_ATTENTE: StatutCourrier[] = ['RECU', 'NOTIFIE', 'RELANCE', 'A_RETOURNER'];
/** DASH-02 : « en attente depuis plus de sept jours ». */
const SEUIL_ANCIENNETE = 7;
/** Part des courriers de plus de 7 jours à partir de laquelle un site est « à surveiller ». */
const SEUIL_SURVEILLANCE = 0.25;
const DELAIS_PAR_DEFAUT = {
  delaiRelance1: 3,
  delaiRelance2: 7,
  delaiAlerteManager: 10,
  delaiRetour: 15,
};

/** Les N derniers jours (à Tunis), du plus ancien à aujourd'hui : ['2026-11-15', …, '2026-12-14']. */
function derniersJours(nombre: number, maintenant: Date): string[] {
  const aujourdHui = Date.parse(`${dateTunis(maintenant)}T00:00:00Z`);
  return Array.from({ length: nombre }, (_, i) =>
    new Date(aujourdHui - (nombre - 1 - i) * JOUR_MS).toISOString().slice(0, 10),
  );
}

/** Fin d'une journée à Tunis (UTC+1, sans heure d'été) : 23:59:59.999 à Tunis = 22:59:59.999 UTC. */
function finDeJournee(jour: string): Date {
  return new Date(Date.parse(`${jour}T23:59:59.999Z`) - HEURE_MS);
}

function moyenne(valeurs: number[]): number | null {
  return valeurs.length ? valeurs.reduce((a, b) => a + b, 0) / valeurs.length : null;
}

const arrondi = (valeur: number | null) => (valeur === null ? null : Math.round(valeur * 10) / 10);

/**
 * Tableau de bord (DASH-01 à DASH-05, US-09) : manager pour son site, super admin pour un site ou tous.
 * Tout est calculé à la demande à partir des courriers et des retraits : les chiffres sont toujours à jour.
 */
@Injectable()
export class TableauDeBordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly relances: RelancesService,
  ) {}

  async indicateurs(utilisateur: UtilisateurConnecte, siteId?: string) {
    if (siteId) verifierAccesSite(utilisateur, siteId);
    const sites = await this.prisma.site.findMany({
      where: siteId
        ? { id: siteId }
        : utilisateur.role === 'SUPER_ADMIN'
          ? {}
          : { id: { in: utilisateur.siteIds } },
      include: { parametres: true },
      // Ordre de création : Tunis puis La Charguia (couleurs fixes par site dans les graphiques).
      orderBy: { creeLe: 'asc' },
    });
    const siteIds = sites.map((s) => s.id);
    const maintenant = new Date();
    const jours30 = derniersJours(30, maintenant);
    const jours14 = derniersJours(14, maintenant);
    const debut30 = new Date(Date.parse(`${jours30[0]}T00:00:00Z`) - HEURE_MS);
    const debut60 = new Date(debut30.getTime() - 30 * JOUR_MS);

    const [
      enAttente,
      recus60,
      retraits60,
      courbe,
      notificationsEchec,
      alertes,
      incidents30,
      agents,
    ] = await Promise.all([
      this.prisma.courrierEntrant.findMany({
        where: { siteId: { in: siteIds }, statut: { in: STATUTS_EN_ATTENTE }, retraitId: null },
        select: { siteId: true, statut: true, dateReception: true },
      }),
      this.prisma.courrierEntrant.findMany({
        where: { siteId: { in: siteIds }, dateReception: { gte: debut60 } },
        select: { siteId: true, dateReception: true, societeId: true },
      }),
      // DASH-03 : temps entre la réception et le retrait, pour les retraits des 60 derniers jours.
      this.prisma.courrierEntrant.findMany({
        where: { siteId: { in: siteIds }, retrait: { dateHeure: { gte: debut60 } } },
        select: { siteId: true, dateReception: true, retrait: { select: { dateHeure: true } } },
      }),
      // Courbe « en attente » des 14 derniers jours : les courriers qui attendent encore,
      // plus ceux retirés pendant la période (ils attendaient avant leur retrait).
      this.prisma.courrierEntrant.findMany({
        where: {
          siteId: { in: siteIds },
          OR: [
            { statut: { in: STATUTS_EN_ATTENTE }, retraitId: null },
            { retrait: { dateHeure: { gte: finDeJournee(jours14[0]) } } },
          ],
        },
        select: { siteId: true, dateReception: true, retrait: { select: { dateHeure: true } } },
      }),
      this.prisma.notification.count({
        where: { statutEnvoi: 'ECHEC', courrier: { siteId: { in: siteIds } } },
      }),
      this.prisma.courrierEntrant.count({
        where: {
          siteId: { in: siteIds },
          statut: 'RELANCE',
          retraitId: null,
          notifications: { some: { type: 'ALERTE_MANAGER' } },
        },
      }),
      this.prisma.incident.findMany({
        where: { courrier: { siteId: { in: siteIds } }, dateDeclaration: { gte: debut30 } },
        select: { courrier: { select: { siteId: true } } },
      }),
      this.prisma.utilisateur.findMany({
        where: { role: 'RECEPTIONNISTE', actif: true, sites: { some: { id: { in: siteIds } } } },
        select: { sites: { select: { id: true } } },
      }),
    ]);

    // ── DASH-02 : en attente, dont plus de 7 jours, par statut ──
    const ancien = (c: { dateReception: Date }) =>
      joursCalendaires(c.dateReception, maintenant) > SEUIL_ANCIENNETE;
    const parStatut = { RECU: 0, NOTIFIE: 0, RELANCE: 0, A_RETOURNER: 0 } as Record<string, number>;
    for (const c of enAttente) parStatut[c.statut]++;

    // ── DASH-01 : volume reçu par jour et par site (30 jours) ──
    const recus30 = recus60.filter((c) => c.dateReception >= debut30);
    const volumeParJour = jours30.map((jour) => {
      const parSite: Record<string, number> = Object.fromEntries(sites.map((s) => [s.code, 0]));
      for (const c of recus30) {
        if (dateTunis(c.dateReception) === jour) {
          const code = sites.find((s) => s.id === c.siteId)!.code;
          parSite[code]++;
        }
      }
      return { jour, total: Object.values(parSite).reduce((a, b) => a + b, 0), parSite };
    });

    // ── DASH-03 : temps moyen de retrait (heures), ce mois-ci et le mois d'avant ──
    const delai = (c: { dateReception: Date; retrait: { dateHeure: Date } | null }) =>
      (c.retrait!.dateHeure.getTime() - c.dateReception.getTime()) / HEURE_MS;
    const retraits30 = retraits60.filter((c) => c.retrait!.dateHeure >= debut30);
    const retraitsAvant = retraits60.filter((c) => c.retrait!.dateHeure < debut30);
    const delais30 = retraits30.map(delai);
    const part = (filtre: (h: number) => boolean) =>
      delais30.length ? Math.round((delais30.filter(filtre).length / delais30.length) * 100) : null;

    // ── Courbe « en attente » : nombre de courriers à l'accueil à la fin de chaque jour ──
    const courbeAttente = jours14.map((jour) => {
      const fin = finDeJournee(jour);
      return {
        jour,
        enAttente: courbe.filter(
          (c) => c.dateReception <= fin && (!c.retrait || c.retrait.dateHeure > fin),
        ).length,
      };
    });

    // ── DASH-04 : sociétés par volume (30 jours) ──
    const volumeParSociete = new Map<string, number>();
    for (const c of recus30)
      volumeParSociete.set(c.societeId, (volumeParSociete.get(c.societeId) ?? 0) + 1);
    const top = [...volumeParSociete.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const nomsSocietes = await this.prisma.societe.findMany({
      where: { id: { in: top.map(([id]) => id) } },
      select: { id: true, raisonSociale: true },
    });
    const societes = top.map(([id, volume]) => ({
      id,
      raisonSociale: nomsSocietes.find((s) => s.id === id)?.raisonSociale ?? '—',
      volume,
    }));

    // ── Comparaison des sites (vue globale) ──
    const parSite = sites.map((site) => {
      const attente = enAttente.filter((c) => c.siteId === site.id);
      const plusDe7 = attente.filter(ancien).length;
      const recus = recus30.filter((c) => c.siteId === site.id).length;
      const incidents = incidents30.filter((i) => i.courrier.siteId === site.id).length;
      return {
        id: site.id,
        code: site.code,
        nom: site.nom,
        agents: agents.filter((a) => a.sites.some((s) => s.id === site.id)).length,
        enAttente: attente.length,
        plusDe7Jours: plusDe7,
        volume30Jours: recus,
        tempsMoyenRetraitHeures: arrondi(
          moyenne(retraits30.filter((c) => c.siteId === site.id).map(delai)),
        ),
        // DASH-05 (P2) : incidents / courriers reçus, sur 30 jours.
        tauxIncident: recus ? arrondi((incidents / recus) * 100) : null,
        etat:
          attente.length && plusDe7 / attente.length >= SEUIL_SURVEILLANCE
            ? 'A_SURVEILLER'
            : 'NORMAL',
        delaisParDefaut:
          !site.parametres ||
          (Object.keys(DELAIS_PAR_DEFAUT) as (keyof typeof DELAIS_PAR_DEFAUT)[]).every(
            (cle) => site.parametres![cle] === DELAIS_PAR_DEFAUT[cle],
          ),
      };
    });

    const retoursAValider = parStatut.A_RETOURNER;
    return {
      sites: sites.map((s) => ({ id: s.id, code: s.code, nom: s.nom })),
      genereLe: maintenant,
      enAttente: {
        total: enAttente.length,
        plusDe7Jours: enAttente.filter(ancien).length,
        parStatut,
        courbe: courbeAttente,
        // Sur la courbe : écart avec la veille.
        depuisHier:
          courbeAttente.length >= 2
            ? courbeAttente.at(-1)!.enAttente - courbeAttente.at(-2)!.enAttente
            : 0,
      },
      volume: {
        parJour: volumeParJour,
        total30Jours: recus30.length,
        total7Jours: volumeParJour.slice(-7).reduce((a, j) => a + j.total, 0),
      },
      retrait: {
        tempsMoyenHeures: arrondi(moyenne(delais30)),
        tempsMoyenMoisPrecedentHeures: arrondi(moyenne(retraitsAvant.map(delai))),
        nombre30Jours: delais30.length,
        partSous24h: part((h) => h <= 24),
        partSous48h: part((h) => h <= 48),
        partApres48h: part((h) => h > 48),
      },
      incidents: {
        nombre30Jours: incidents30.length,
        taux: recus30.length ? arrondi((incidents30.length / recus30.length) * 100) : null,
      },
      societes,
      parSite,
      aTraiter: {
        retoursAValider,
        alertes,
        emailsEnEchec: notificationsEchec,
        derniereTacheRelances: await this.relances.derniereExecution(siteIds),
        comptesInactifs:
          utilisateur.role === 'SUPER_ADMIN' && !siteId ? await this.comptesInactifs() : [],
      },
    };
  }

  /** Comptes actifs sans connexion depuis 30 jours (vue globale du super admin). */
  private async comptesInactifs() {
    const depuis = new Date(Date.now() - 30 * JOUR_MS);
    const [utilisateurs, connexions] = await Promise.all([
      this.prisma.utilisateur.findMany({
        where: { actif: true, creeLe: { lt: depuis } },
        select: { id: true, prenom: true, nom: true, role: true },
      }),
      this.prisma.journalAudit.findMany({
        where: { action: 'CONNEXION', dateHeure: { gte: depuis } },
        select: { utilisateurId: true },
        distinct: ['utilisateurId'],
      }),
    ]);
    const connectes = new Set(connexions.map((c) => c.utilisateurId));
    return utilisateurs.filter((u) => !connectes.has(u.id));
  }
}
