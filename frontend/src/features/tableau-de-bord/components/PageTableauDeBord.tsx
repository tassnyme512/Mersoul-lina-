'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listerCourriers, type Courrier } from '@/services/courriersService';
import { chargerIndicateurs, type Indicateurs } from '@/services/tableauDeBordService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { TYPE_COURRIER_LABELS } from '@/shared/constants/labels';
import { Icone } from '@/shared/icones/Icone';
import {
  Alerte,
  Anciennete,
  Avatar,
  Bouton,
  ControleSegmente,
  EnTetePage,
  Panneau,
  PastilleStatut,
} from '@/shared/ui';
import { telechargerCsv } from '@/shared/utils/csv';
import { Anneau, Courbe, Donut, Histogramme, Repartition, type Part } from './Graphiques';
import {
  AvatarSociete,
  Classement,
  LigneATraiter,
  exporterIndicateurs,
  nomCourt,
  phraseTache,
} from './communs';
import styles from './tableau-de-bord.module.css';

const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Couleurs des statuts : les mêmes repères que les pastilles et l'ancienneté. */
export const PARTS_STATUT = [
  { cle: 'RECU', libelle: 'Reçu', couleur: 'var(--ml-lavender)' },
  { cle: 'NOTIFIE', libelle: 'Notifié', couleur: 'var(--ml-indigo)' },
  { cle: 'RELANCE', libelle: 'Relancé', couleur: 'var(--ml-age-3)' },
  { cle: 'A_RETOURNER', libelle: 'À retourner', couleur: 'var(--ml-age-15)' },
] as const;

/** « 3 h de moins que le mois dernier ». */
function comparaisonMois(actuel: number | null, precedent: number | null) {
  if (actuel === null || precedent === null)
    return 'Pas encore de comparaison avec le mois dernier';
  const ecart = Math.round(actuel - precedent);
  if (ecart === 0) return 'Comme le mois dernier';
  return `${Math.abs(ecart)} h de ${ecart < 0 ? 'moins' : 'plus'} que le mois dernier`;
}

/**
 * Tableau de bord d'un site (DASH-01 à DASH-04, US-09) :
 * ce qui attend à l'accueil, la vitesse de retrait, le volume reçu et ce qu'il reste à traiter.
 */
export function PageTableauDeBord({ siteId }: { siteId: string }) {
  const { utilisateur } = useAuth();
  const { choisirSite } = useSite();
  const nomSite = nomCourt(utilisateur?.sites.find((s) => s.id === siteId)?.nom ?? '');
  const [donnees, setDonnees] = useState<{
    siteId: string;
    indicateurs: Indicateurs;
    derniers: Courrier[];
  } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [periode, setPeriode] = useState<'7' | '30'>('30');
  const [aujourdHui] = useState(() => DATE_LONGUE.format(new Date()));

  useEffect(() => {
    let annule = false;
    Promise.all([chargerIndicateurs(siteId), listerCourriers({ siteId })])
      .then(
        ([indicateurs, page]) =>
          !annule && setDonnees({ siteId, indicateurs, derniers: page.elements.slice(0, 5) }),
      )
      .catch((e: Error) => !annule && setErreur(e.message));
    return () => {
      annule = true;
    };
  }, [siteId]);

  const i = donnees?.siteId === siteId ? donnees.indicateurs : null;
  const derniers = donnees?.siteId === siteId ? donnees.derniers : [];
  const jours = i ? i.volume.parJour.slice(periode === '7' ? -7 : -30) : [];
  const totalPeriode = jours.reduce((s, j) => s + j.total, 0);
  const estSuperAdmin = utilisateur?.role === 'SUPER_ADMIN';

  const partsStatut: Part[] = PARTS_STATUT.map((p) => ({
    ...p,
    valeur: i?.enAttente.parStatut[p.cle] ?? 0,
  }));
  const partsRetrait: Part[] = i
    ? [
        {
          cle: '24',
          libelle: 'Sous 24 h',
          valeur: i.retrait.partSous24h ?? 0,
          couleur: 'var(--ml-indigo)',
        },
        {
          cle: '48',
          libelle: 'De 24 à 48 h',
          valeur: (i.retrait.partSous48h ?? 0) - (i.retrait.partSous24h ?? 0),
          couleur: 'var(--ml-lavender)',
        },
        {
          cle: 'plus',
          libelle: 'Après 48 h',
          valeur: i.retrait.partApres48h ?? 0,
          couleur: 'var(--ml-age-3)',
        },
      ]
    : [];

  return (
    <div className={styles.page}>
      <EnTetePage
        titre="Tableau de bord"
        sousTitre={`Site de ${nomSite} · ${aujourdHui}`}
        actions={
          <>
            {estSuperAdmin && (
              <Bouton variante="secondaire" onClick={() => choisirSite('tous')}>
                <Icone nom="chevronGauche" /> Tous les sites
              </Bouton>
            )}
            <Bouton
              variante="secondaire"
              disabled={!i}
              onClick={() =>
                i &&
                telechargerCsv(
                  `tableau-de-bord-${nomSite}-${i.genereLe.slice(0, 10)}.csv`,
                  exporterIndicateurs(i),
                )
              }
            >
              <Icone nom="telecharger" /> Exporter en CSV
            </Bouton>
          </>
        }
      />

      {erreur && <Alerte>{erreur}</Alerte>}

      <div className={styles.ligneHaut}>
        {/* DASH-02 : courriers en attente */}
        <Panneau className={styles.heros}>
          <div className={styles.herosTete}>
            <div>
              <h2 className={styles.herosTitre}>Courriers en attente</h2>
              <p className={styles.herosChiffre}>{i?.enAttente.total ?? '—'}</p>
              <p className={styles.herosDetail}>
                dont <b>{i?.enAttente.plusDe7Jours ?? 0}</b> de plus de 7 jours
              </p>
            </div>
            {i?.retrait.partSous48h != null && (
              <div className={styles.herosAnneau}>
                <Anneau pourcentage={i.retrait.partSous48h} />
                <span>retirés sous 48 h</span>
              </div>
            )}
          </div>
          {i && <Courbe points={i.enAttente.courbe} />}
          <div className={styles.herosPied}>
            <span>14 derniers jours</span>
            {i && (
              <b>
                {i.enAttente.depuisHier === 0
                  ? 'Comme hier'
                  : `${i.enAttente.depuisHier > 0 ? '+' : '−'}${Math.abs(i.enAttente.depuisHier)} depuis hier`}
              </b>
            )}
          </div>
        </Panneau>

        {/* DASH-03 : temps moyen de retrait */}
        <Panneau className={styles.carte}>
          <h2 className={styles.carteTitre}>Temps moyen de retrait</h2>
          <p className={styles.chiffre}>
            {i?.retrait.tempsMoyenHeures != null ? Math.round(i.retrait.tempsMoyenHeures) : '—'}
            <span>
              {i?.retrait.tempsMoyenHeures != null && Math.round(i.retrait.tempsMoyenHeures) < 2
                ? 'heure'
                : 'heures'}
            </span>
          </p>
          <p className={styles.detail}>
            {i
              ? comparaisonMois(i.retrait.tempsMoyenHeures, i.retrait.tempsMoyenMoisPrecedentHeures)
              : ' '}
          </p>
          <Repartition parts={partsRetrait} />
          <div className={styles.repartitionLegende}>
            {partsRetrait.map((p) => (
              <span key={p.cle}>
                <i style={{ background: p.couleur }} /> {p.libelle} <b>{p.valeur} %</b>
              </span>
            ))}
          </div>
          <p className={styles.note}>
            Sur {i?.retrait.nombre30Jours ?? 0} retrait
            {(i?.retrait.nombre30Jours ?? 0) > 1 ? 's' : ''} des 30 derniers jours
          </p>
        </Panneau>

        {/* Répartition par statut */}
        <Panneau className={styles.carte}>
          <h2 className={styles.carteTitre}>Courriers par statut</h2>
          <Donut parts={partsStatut} centre={i?.enAttente.total ?? '—'} sousCentre="en attente" />
        </Panneau>
      </div>

      <div className={styles.ligneMilieu}>
        {/* DASH-01 : volume reçu */}
        <Panneau className={styles.carte}>
          <div className={styles.carteEntete}>
            <h2 className={styles.titreSection}>Volume reçu</h2>
            <ControleSegmente
              libelle="Période"
              valeur={periode}
              onChange={setPeriode}
              options={[
                { valeur: '7', libelle: '7 j' },
                { valeur: '30', libelle: '30 j' },
              ]}
            />
          </div>
          <p className={styles.chiffreVolume}>
            {totalPeriode}
            <span>
              courriers sur {periode} jours ·{' '}
              {(totalPeriode / Number(periode)).toLocaleString('fr-FR', {
                maximumFractionDigits: 1,
              })}{' '}
              par jour
            </span>
          </p>
          {i && (
            <Histogramme
              jours={jours.map((j) => j.jour)}
              series={[
                {
                  cle: 'total',
                  libelle: 'Reçus',
                  couleur: 'var(--ml-indigo)',
                  couleurDouce: '#c9cbf2',
                },
              ]}
              valeur={(index) => jours[index].total}
              mettreEnAvant
            />
          )}
        </Panneau>

        <Panneau className={styles.carte}>
          <h2 className={styles.titreSection}>À traiter</h2>
          <ul className={styles.aTraiter}>
            <LigneATraiter
              icone="retour"
              ton="danger"
              texte={
                <>
                  <b>{i?.aTraiter.retoursAValider ?? 0}</b> retour
                  {(i?.aTraiter.retoursAValider ?? 0) > 1 ? 's' : ''} à valider
                </>
              }
              action="Valider"
              lien="/relances"
              principal={(i?.aTraiter.retoursAValider ?? 0) > 0}
            />
            <LigneATraiter
              icone="alerte"
              ton="attention"
              texte={
                <>
                  <b>{i?.aTraiter.alertes ?? 0}</b> alerte
                  {(i?.aTraiter.alertes ?? 0) > 1 ? 's' : ''} J+10
                </>
              }
              action="Voir"
              lien="/relances"
            />
            <LigneATraiter
              icone="email"
              ton="indigo"
              texte={
                <>
                  <b>{i?.aTraiter.emailsEnEchec ?? 0}</b> email
                  {(i?.aTraiter.emailsEnEchec ?? 0) > 1 ? 's' : ''} non envoyé
                  {(i?.aTraiter.emailsEnEchec ?? 0) > 1 ? 's' : ''}
                </>
              }
              action="Voir"
              lien="/notifications"
            />
          </ul>
          <p className={styles.tache}>
            <Icone nom="historique" taille={16} />{' '}
            {phraseTache(i?.aTraiter.derniereTacheRelances ?? null)}
          </p>
        </Panneau>
      </div>

      <div className={styles.ligneBas}>
        {/* DASH-04 : sociétés par volume */}
        <Panneau className={styles.carte}>
          <div className={styles.carteEntete}>
            <h2 className={styles.titreSection}>Sociétés</h2>
            <span className={styles.note}>30 jours</span>
          </div>
          <Classement societes={i?.societes ?? []} avecAvatar />
        </Panneau>

        <Panneau className={styles.carte}>
          <div className={styles.carteEntete}>
            <h2 className={styles.titreSection}>Derniers courriers</h2>
            <Link href="/courriers" className={styles.lienDiscret}>
              Tout voir
            </Link>
          </div>
          {derniers.length === 0 ? (
            <p className={styles.vide}>Aucun courrier pour l’instant.</p>
          ) : (
            <div className={styles.tableauDefilant}>
              <table className={styles.tableau}>
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Destinataire</th>
                    <th>Type</th>
                    <th>Emplacement</th>
                    <th>Reçu</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {derniers.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/courriers/${c.id}`} className={styles.numero}>
                          {c.numeroInterne}
                        </Link>
                      </td>
                      <td>
                        <span className={styles.destinataire}>
                          {c.membre ? (
                            <Avatar prenom={c.membre.prenom} nom={c.membre.nom} />
                          ) : (
                            <AvatarSociete nom={c.societe.raisonSociale} />
                          )}
                          <b>
                            {c.membre
                              ? `${c.membre.prenom} ${c.membre.nom}`
                              : c.societe.raisonSociale}
                          </b>
                          {c.membre && <span>{c.societe.raisonSociale}</span>}
                        </span>
                      </td>
                      <td>{TYPE_COURRIER_LABELS[c.type]}</td>
                      <td>{c.emplacement.code}</td>
                      <td>
                        <Anciennete dateReception={c.dateReception} />
                      </td>
                      <td>
                        <PastilleStatut statut={c.statut} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panneau>
      </div>
    </div>
  );
}

/** Manager : le tableau de bord du site choisi dans la barre de navigation. */
export function EcranTableauDeBord() {
  const { siteSelectionne } = useSite();
  const { utilisateur } = useAuth();
  const siteId = siteSelectionne === 'tous' ? utilisateur?.sites[0]?.id : siteSelectionne;
  return siteId ? <PageTableauDeBord siteId={siteId} /> : null;
}
