'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  chargerSynthese,
  executerRelances,
  relancerCourrier,
  relancesEnCours,
  reporterRetour,
  retoursAValider,
  validerRetour,
  type RelanceEnCours,
  type RetourAValider,
  type SyntheseRelances,
} from '@/services/relancesService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { TYPE_COURRIER_LABELS } from '@/shared/constants/labels';
import { Icone, type NomIcone } from '@/shared/icones/Icone';
import { Alerte, Avatar, Bouton, EnTetePage, Panneau, PastilleStatut } from '@/shared/ui';
import styles from './relances.module.css';

const JOUR_COURT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « 5 déc. » à partir d'une date AAAA-MM-JJ ou d'un instant. */
function jourCourt(date: string) {
  const instant = date.length === 10 ? new Date(`${date}T12:00:00Z`) : new Date(date);
  return JOUR_COURT.format(instant);
}

const LIBELLE_ACTION: Record<string, string> = {
  RELANCE_1: 'Relance 1',
  RELANCE_2: 'Relance 2',
  ALERTE_MANAGER: 'Alerte manager',
};

/** Une fiche CSV lisible par Excel (séparateur « ; », accents conservés). */
function telechargerCsv(nomFichier: string, lignes: string[][]) {
  const echapper = (valeur: string) => `"${valeur.replace(/"/g, '""')}"`;
  const contenu = '﻿' + lignes.map((ligne) => ligne.map(echapper).join(';')).join('\r\n');
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([contenu], { type: 'text/csv;charset=utf-8' }));
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(lien.href);
}

function nomDe(courrier: {
  membre: { prenom: string; nom: string } | null;
  societe: { raisonSociale: string };
}) {
  return courrier.membre
    ? `${courrier.membre.prenom} ${courrier.membre.nom}`
    : courrier.societe.raisonSociale;
}

/**
 * Relances et non-retrait (REL-01 à REL-05) : le système relance seul chaque matin ;
 * le manager suit les étapes et ne décide que des retours à l'expéditeur.
 */
export function PageRelances() {
  const { utilisateur } = useAuth();
  const { siteSelectionne } = useSite();
  const siteId = siteSelectionne === 'tous' ? undefined : siteSelectionne;
  const nomSite = utilisateur?.sites
    .find((s) => s.id === siteId)
    ?.nom.replace(/^Startup Village\s+/i, '');

  const [synthese, setSynthese] = useState<SyntheseRelances | null>(null);
  // Calculé au chargement : la prochaine exécution tombe-t-elle demain ?
  const [prochaineDemain, setProchaineDemain] = useState(false);
  const [enCours, setEnCours] = useState<RelanceEnCours[] | null>(null);
  const [retours, setRetours] = useState<RetourAValider[] | null>(null);
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const actualiser = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let annule = false;
    Promise.all([chargerSynthese(siteId), relancesEnCours(siteId), retoursAValider(siteId)])
      .then(([s, e, r]) => {
        if (annule) return;
        setSynthese(s);
        setProchaineDemain(
          new Date(s.prochaineExecution).getTime() - Date.now() > 12 * 60 * 60 * 1000,
        );
        setEnCours(e);
        setRetours(r);
      })
      .catch((e: Error) => !annule && setMessage({ ton: 'erreur', texte: e.message }));
    return () => {
      annule = true;
    };
  }, [siteId, version]);

  /** Lance une action, affiche son résultat, puis recharge l'écran. */
  async function agir(cle: string, travail: () => Promise<string>) {
    setAction(cle);
    setMessage(null);
    try {
      setMessage({ ton: 'succes', texte: await travail() });
      actualiser();
    } catch (e) {
      setMessage({ ton: 'erreur', texte: e instanceof Error ? e.message : 'Action impossible.' });
    } finally {
      setAction(null);
    }
  }

  const lancer = () =>
    agir('executer', async () => {
      const bilans = await executerRelances(siteId);
      const total = bilans.reduce(
        (t, b) => ({
          relances: t.relances + b.relances1 + b.relances2,
          alertes: t.alertes + b.alertes,
          retours: t.retours + b.retours,
        }),
        { relances: 0, alertes: 0, retours: 0 },
      );
      return `Relances lancées : ${total.relances} relance(s), ${total.alertes} alerte(s), ${total.retours} retour(s) proposé(s).`;
    });

  function exporter() {
    const lignes = [
      [
        'Numéro',
        'Destinataire',
        'Société',
        'Reçu le',
        'Jours',
        'Étape',
        'Dernière action',
        'Prochaine étape',
      ],
      ...(enCours ?? []).map((c) => [
        c.numeroInterne,
        nomDe(c),
        c.societe.raisonSociale,
        c.dateReception.slice(0, 10),
        String(c.jours),
        c.etape ?? '',
        c.derniereAction
          ? `${LIBELLE_ACTION[c.derniereAction.type]} ${c.derniereAction.date.slice(0, 10)}`
          : '',
        `${c.prochaineEtape.libelle} ${c.prochaineEtape.date}`,
      ]),
      ...(retours ?? []).map((c) => [
        c.numeroInterne,
        nomDe(c),
        c.societe.raisonSociale,
        c.dateReception.slice(0, 10),
        String(c.jours),
        'A_RETOURNER',
        `${c.relances} relance(s)${c.alerte ? ', alerte' : ''}`,
        'Retour à valider',
      ]),
    ];
    telechargerCsv(
      `relances-${nomSite ?? 'tous-les-sites'}-${new Date().toISOString().slice(0, 10)}.csv`,
      lignes,
    );
  }

  const delais = synthese?.delais;
  const cartes: {
    cle: string;
    delai: string;
    titre: string;
    sousTitre: string;
    nombre: number;
    couleur: string;
    icone: NomIcone;
  }[] = [
    {
      cle: 'r1',
      delai: `J+${delais?.delaiRelance1 ?? 3}`,
      titre: '1re relance',
      sousTitre: 'Email au destinataire',
      nombre: synthese?.etapes.relance1 ?? 0,
      couleur: 'var(--ml-age-3)',
      icone: 'email',
    },
    {
      cle: 'r2',
      delai: `J+${delais?.delaiRelance2 ?? 7}`,
      titre: '2e relance',
      sousTitre: 'Email au destinataire',
      nombre: synthese?.etapes.relance2 ?? 0,
      couleur: 'var(--ml-age-7)',
      icone: 'email',
    },
    {
      cle: 'al',
      delai: `J+${delais?.delaiAlerteManager ?? 10}`,
      titre: 'Alerte',
      sousTitre: 'Notification au manager',
      nombre: synthese?.etapes.alerte ?? 0,
      couleur: 'var(--ml-age-10)',
      icone: 'alerte',
    },
    {
      cle: 're',
      delai: `J+${delais?.delaiRetour ?? 15}`,
      titre: "Retour à l'expéditeur",
      sousTitre: 'À valider par le manager',
      nombre: synthese?.etapes.aRetourner ?? 0,
      couleur: 'var(--ml-age-15)',
      icone: 'retour',
    },
  ];

  const derniere = synthese?.derniereExecution;
  const prochaine = synthese && new Date(synthese.prochaineExecution);

  return (
    <>
      <div className={styles.entete}>
        <EnTetePage
          titre="Relances et non-retrait"
          sousTitre="Le système relance seul. Vous ne validez que les retours."
        />
        <div className={styles.actionsEntete}>
          <Bouton onClick={lancer} disabled={action !== null}>
            <Icone nom="historique" taille={16} />
            {action === 'executer' ? 'En cours…' : 'Lancer maintenant'}
          </Bouton>
          <Bouton onClick={exporter} disabled={!enCours}>
            <Icone nom="telecharger" taille={16} />
            Exporter en CSV
          </Bouton>
        </div>
      </div>

      {message && (
        <div style={{ marginBottom: 14 }}>
          <Alerte ton={message.ton}>{message.texte}</Alerte>
        </div>
      )}

      <div className={styles.etapes}>
        {cartes.map((carte, index) => (
          <Fragment key={carte.cle}>
            {index > 0 && (
              <span className={styles.fleche} aria-hidden="true">
                <Icone nom="chevronDroite" />
              </span>
            )}
            <Panneau className={styles.carte}>
              <div className={styles.carteTete}>
                <span className={styles.tuileIcone} style={{ background: carte.couleur }}>
                  <Icone nom={carte.icone} taille={20} />
                </span>
                <b>{carte.delai}</b>
              </div>
              <strong>{carte.titre}</strong>
              <small>{carte.sousTitre}</small>
              <div className={styles.compte}>
                <span>{synthese ? carte.nombre : '…'}</span>
                <span>courrier{carte.nombre > 1 ? 's' : ''}</span>
              </div>
            </Panneau>
          </Fragment>
        ))}
      </div>

      <div className={styles.execution}>
        <Icone nom="historique" taille={18} />
        <span>
          Tâche planifiée chaque jour à {String(synthese?.heureExecution ?? 6).padStart(2, '0')}:00
          {derniere
            ? ` · dernière exécution ${jourCourt(derniere.date)} à ${HEURE.format(new Date(derniere.date))}${derniere.manuelle ? ' (manuelle)' : ''} : ${derniere.relances} relance(s), ${derniere.alertes} alerte(s), ${derniere.retours} retour(s)`
            : ' · pas encore exécutée'}
          {prochaine &&
            ` · prochaine ${prochaineDemain ? 'demain' : "aujourd'hui"} ${HEURE.format(prochaine)}`}
          {delais
            ? ` · délais du site : ${delais.delaiRelance1}, ${delais.delaiRelance2}, ${delais.delaiAlerteManager} et ${delais.delaiRetour} jours`
            : ' · délais propres à chaque site'}
        </span>
      </div>

      <div className={styles.grille}>
        <Panneau className={styles.bloc}>
          <h2>Relances en cours</h2>
          <div className={styles.tableau}>
            <table>
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>Destinataire</th>
                  <th>Dernière action</th>
                  <th>Prochaine étape</th>
                  <th aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {enCours?.map((courrier) => (
                  <tr key={courrier.id}>
                    <td>
                      <Link href={`/courriers/${courrier.id}`} className={styles.numero}>
                        {courrier.numeroInterne}
                      </Link>
                    </td>
                    <td>
                      <div className={styles.personne}>
                        {courrier.membre ? (
                          <Avatar prenom={courrier.membre.prenom} nom={courrier.membre.nom} />
                        ) : (
                          <Avatar prenom={courrier.societe.raisonSociale} nom="" />
                        )}
                        <div>
                          <b>{nomDe(courrier)}</b>
                          <small>{courrier.societe.raisonSociale}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {courrier.derniereAction
                        ? `${LIBELLE_ACTION[courrier.derniereAction.type]} · ${jourCourt(courrier.derniereAction.date)}`
                        : '—'}
                    </td>
                    <td>
                      {courrier.prochaineEtape.libelle} · {jourCourt(courrier.prochaineEtape.date)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Bouton
                        taille="petite"
                        disabled={action !== null}
                        onClick={() =>
                          agir(`relancer-${courrier.id}`, async () => {
                            const notification = await relancerCourrier(courrier.id);
                            return notification.statutEnvoi === 'ECHEC'
                              ? `La relance de ${courrier.numeroInterne} n'a pas pu partir (voir Notifications).`
                              : `Relance envoyée à ${notification.destinataireEmail}.`;
                          })
                        }
                      >
                        <Icone nom="cloche" taille={15} />
                        {action === `relancer-${courrier.id}` ? 'Envoi…' : 'Relancer'}
                      </Bouton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {enCours && enCours.length === 0 && (
              <div className={styles.vide}>
                Aucune relance en cours : tout est retiré dans les délais.
              </div>
            )}
          </div>
        </Panneau>

        <Panneau className={styles.bloc}>
          <h2>
            Retours à valider <span className={styles.etiquetteRole}>Manager</span>
          </h2>
          <div className={styles.retours}>
            {retours?.length === 0 && (
              <div className={styles.vide}>Aucun courrier à retourner à l&apos;expéditeur.</div>
            )}
            {retours?.map((courrier) => (
              <div key={courrier.id} className={styles.retour}>
                <div className={styles.retourTete}>
                  {courrier.membre ? (
                    <Avatar prenom={courrier.membre.prenom} nom={courrier.membre.nom} />
                  ) : (
                    <Avatar prenom={courrier.societe.raisonSociale} nom="" />
                  )}
                  <div>
                    <b>{nomDe(courrier)}</b>
                    <small>
                      {courrier.societe.raisonSociale} · {TYPE_COURRIER_LABELS[courrier.type]} ·{' '}
                      <Link href={`/courriers/${courrier.id}`}>{courrier.numeroInterne}</Link> ·{' '}
                      {courrier.emplacement.code}
                    </small>
                  </div>
                  <PastilleStatut statut={courrier.statut} />
                </div>
                <div className={styles.retourResume}>
                  En attente depuis {courrier.jours} jours ·{' '}
                  {courrier.relances === 0
                    ? 'aucune relance envoyée'
                    : `${courrier.relances} relance${courrier.relances > 1 ? 's' : ''}${courrier.alerte ? ' et 1 alerte' : ''} sans retrait`}
                </div>
                <div className={styles.retourActions}>
                  <Bouton
                    variante="primaire"
                    taille="petite"
                    disabled={action !== null}
                    onClick={() =>
                      agir(`retour-${courrier.id}`, async () => {
                        await validerRetour(courrier.id);
                        return `${courrier.numeroInterne} : retour à l'expéditeur validé.`;
                      })
                    }
                  >
                    <Icone nom="retour" taille={15} />
                    Valider le retour
                  </Bouton>
                  <Bouton
                    taille="petite"
                    disabled={action !== null}
                    onClick={() =>
                      agir(`report-${courrier.id}`, async () => {
                        const resultat = await reporterRetour(courrier.id, 5);
                        return `${courrier.numeroInterne} gardé 5 jours de plus : retour reproposé le ${jourCourt(resultat.retourReporteAu)}`;
                      })
                    }
                  >
                    Garder 5 jours de plus
                  </Bouton>
                </div>
              </div>
            ))}
          </div>
        </Panneau>
      </div>
    </>
  );
}
