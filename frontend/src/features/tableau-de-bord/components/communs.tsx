import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Indicateurs } from '@/services/tableauDeBordService';
import { Icone, type NomIcone } from '@/shared/icones/Icone';
import { Avatar } from '@/shared/ui';
import styles from './tableau-de-bord.module.css';

/** « Startup Village Tunis » → « Tunis ». */
export function nomCourt(nom: string) {
  return nom.replace(/^Startup Village\s+/i, '');
}

/** Avatar d'une société : initiales des deux premiers mots (« Medianet » → ME). */
export function AvatarSociete({ nom }: { nom: string }) {
  const mots = nom.split(/\s+/);
  return mots.length > 1 ? (
    <Avatar prenom={mots[0]} nom={mots[1]} />
  ) : (
    <Avatar prenom={nom} nom={nom.slice(1)} />
  );
}

const HEURE = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Tunis',
});
const JOUR = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Africa/Tunis',
});

/** « Tâche de 06:00 : 8 relances, 3 alertes ». */
export function phraseTache(tache: Indicateurs['aTraiter']['derniereTacheRelances']) {
  if (!tache) return 'Les relances automatiques n’ont pas encore tourné.';
  const date = new Date(tache.date);
  const quand = `${tache.manuelle ? 'Lancement manuel' : 'Tâche'} du ${JOUR.format(date)} à ${HEURE.format(date)}`;
  const morceaux = [
    `${tache.relances} relance${tache.relances > 1 ? 's' : ''}`,
    `${tache.alertes} alerte${tache.alertes > 1 ? 's' : ''}`,
  ];
  if (tache.retours)
    morceaux.push(
      `${tache.retours} retour${tache.retours > 1 ? 's' : ''} proposé${tache.retours > 1 ? 's' : ''}`,
    );
  return `${quand} : ${morceaux.join(', ')}`;
}

/** Une ligne de la carte « À traiter ». */
export function LigneATraiter({
  icone,
  ton,
  texte,
  sousTexte,
  action,
  lien,
  principal = false,
}: {
  icone: NomIcone;
  ton: 'danger' | 'attention' | 'indigo';
  texte: ReactNode;
  sousTexte?: string;
  action: string;
  lien: string;
  principal?: boolean;
}) {
  return (
    <li className={styles.ligneATraiter}>
      <span className={styles.tuile} data-ton={ton}>
        <Icone nom={icone} taille={18} />
      </span>
      <span className={styles.ligneTexte}>
        <span>{texte}</span>
        {sousTexte && <small>{sousTexte}</small>}
      </span>
      <Link href={lien} className={principal ? styles.actionPrincipale : styles.action}>
        {action}
      </Link>
    </li>
  );
}

/** DASH-04 : les sociétés qui reçoivent le plus, avec une barre proportionnelle au premier. */
export function Classement({
  societes,
  avecAvatar = false,
}: {
  societes: Indicateurs['societes'];
  avecAvatar?: boolean;
}) {
  if (!societes.length)
    return <p className={styles.vide}>Aucun courrier reçu sur les 30 derniers jours.</p>;
  const max = societes[0].volume;
  return (
    <ol className={styles.classement}>
      {societes.map((s) => (
        <li
          key={s.id}
          title={`${s.raisonSociale} : ${s.volume} courrier${s.volume > 1 ? 's' : ''}`}
        >
          {avecAvatar && <AvatarSociete nom={s.raisonSociale} />}
          <span className={styles.classementCorps}>
            <span className={styles.classementTete}>
              <b>{s.raisonSociale}</b>
              <span>
                {s.volume} courrier{s.volume > 1 ? 's' : ''}
              </span>
            </span>
            <span className={styles.classementPiste}>
              <span style={{ width: `${(s.volume / max) * 100}%` }} />
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

const nombre = (valeur: number | null, suffixe = '') =>
  valeur === null ? '' : `${String(valeur).replace('.', ',')}${suffixe}`;

/** Le contenu du CSV « Exporter » : indicateurs, comparaison des sites, volume par jour, sociétés. */
export function exporterIndicateurs(i: Indicateurs): string[][] {
  const codes = i.sites.map((s) => s.code);
  return [
    ['Indicateur', 'Valeur'],
    ['Généré le', new Date(i.genereLe).toLocaleString('fr-FR')],
    ['Sites', i.sites.map((s) => nomCourt(s.nom)).join(', ')],
    ['Courriers en attente', String(i.enAttente.total)],
    ['Dont plus de 7 jours', String(i.enAttente.plusDe7Jours)],
    ['Reçu', String(i.enAttente.parStatut.RECU)],
    ['Notifié', String(i.enAttente.parStatut.NOTIFIE)],
    ['Relancé', String(i.enAttente.parStatut.RELANCE)],
    ['À retourner', String(i.enAttente.parStatut.A_RETOURNER)],
    ['Reçus sur 30 jours', String(i.volume.total30Jours)],
    ['Reçus sur 7 jours', String(i.volume.total7Jours)],
    ['Temps moyen de retrait (h)', nombre(i.retrait.tempsMoyenHeures)],
    ['Temps moyen de retrait, mois précédent (h)', nombre(i.retrait.tempsMoyenMoisPrecedentHeures)],
    ['Retirés sous 48 h (%)', nombre(i.retrait.partSous48h)],
    ['Taux d’incident (%)', nombre(i.incidents.taux)],
    [],
    [
      'Site',
      'Agents',
      'En attente',
      'Plus de 7 jours',
      'Reçus 30 jours',
      'Retrait moyen (h)',
      'Taux d’incident (%)',
      'État',
    ],
    ...i.parSite.map((s) => [
      nomCourt(s.nom),
      String(s.agents),
      String(s.enAttente),
      String(s.plusDe7Jours),
      String(s.volume30Jours),
      nombre(s.tempsMoyenRetraitHeures),
      nombre(s.tauxIncident),
      s.etat === 'NORMAL' ? 'Normal' : 'Délais à surveiller',
    ]),
    [],
    ['Jour', ...(codes.length > 1 ? i.sites.map((s) => nomCourt(s.nom)) : []), 'Total reçus'],
    ...i.volume.parJour.map((j) => [
      j.jour,
      ...(codes.length > 1 ? codes.map((c) => String(j.parSite[c] ?? 0)) : []),
      String(j.total),
    ]),
    [],
    ['Société', 'Courriers reçus (30 jours)'],
    ...i.societes.map((s) => [s.raisonSociale, String(s.volume)]),
  ];
}
