'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  compterNotifications,
  listerNotifications,
  renvoyerNotification,
  type Notification,
} from '@/services/notificationsService';
import type { Page } from '@/services/referentielsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { StatutEnvoi } from '@/shared/constants/enums';
import { TYPE_NOTIFICATION_LABELS } from '@/shared/constants/labels';
import { Icone } from '@/shared/icones/Icone';
import { Alerte, Bouton, EnTetePage, Panneau, PastilleEnvoi, Puce } from '@/shared/ui';
import styles from './notifications.module.css';

const FILTRES: { statut: StatutEnvoi | null; libelle: string }[] = [
  { statut: null, libelle: 'Toutes' },
  { statut: 'ECHEC', libelle: 'En échec' },
  { statut: 'EN_ATTENTE', libelle: 'En attente' },
  { statut: 'ENVOYE', libelle: 'Envoyées' },
];

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Historique des notifications (NOT-03) : chaque email, son destinataire, sa date et son statut d'envoi.
 * Un email en échec peut être renvoyé à la main.
 */
export function PageNotifications() {
  const { utilisateur } = useAuth();
  const { siteSelectionne } = useSite();
  const siteId = siteSelectionne === 'tous' ? undefined : siteSelectionne;
  const nomSite = utilisateur?.sites
    .find((s) => s.id === siteId)
    ?.nom.replace(/^Startup Village\s+/i, '');

  const [statut, setStatut] = useState<StatutEnvoi | null>(null);
  const [numeroPage, setNumeroPage] = useState(1);
  const [resultat, setResultat] = useState<Page<Notification> | null>(null);
  const [compteurs, setCompteurs] = useState<{ echecs: number; enAttente: number } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [renvoiEnCours, setRenvoiEnCours] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const actualiser = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let annule = false;
    listerNotifications({ siteId, statut: statut ?? undefined, page: numeroPage })
      .then((page) => !annule && (setResultat(page), setErreur(null)))
      .catch((e: Error) => !annule && setErreur(e.message));
    compterNotifications(siteId)
      .then((c) => !annule && setCompteurs(c))
      .catch(() => undefined);
    return () => {
      annule = true;
    };
  }, [siteId, statut, numeroPage, version]);

  async function renvoyer(notification: Notification) {
    setRenvoiEnCours(notification.id);
    try {
      const resultatRenvoi = await renvoyerNotification(notification.id);
      if (resultatRenvoi.statutEnvoi === 'ECHEC') {
        setErreur(
          `L'email n'est toujours pas parti : ${resultatRenvoi.erreur ?? 'erreur inconnue'}.`,
        );
      } else {
        setErreur(null);
      }
      actualiser();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Le renvoi a échoué.');
    } finally {
      setRenvoiEnCours(null);
    }
  }

  const nombrePages = resultat ? Math.max(1, Math.ceil(resultat.total / resultat.taille)) : 1;

  return (
    <>
      <EnTetePage
        titre="Notifications"
        sousTitre={`Emails envoyés aux destinataires · ${nomSite ? `site ${nomSite}` : 'tous les sites'}`}
      />

      <Panneau className={styles.filtres}>
        {FILTRES.map((filtre) => (
          <Puce
            key={filtre.libelle}
            actif={statut === filtre.statut}
            compteur={
              filtre.statut === 'ECHEC'
                ? compteurs?.echecs
                : filtre.statut === 'EN_ATTENTE'
                  ? compteurs?.enAttente
                  : undefined
            }
            onClick={() => {
              setStatut(filtre.statut);
              setNumeroPage(1);
            }}
          >
            {filtre.libelle}
          </Puce>
        ))}
      </Panneau>

      {erreur && <Alerte>{erreur}</Alerte>}

      <Panneau className={styles.tableau}>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Courrier</th>
              <th>Destinataire</th>
              <th>Type</th>
              <th>Statut</th>
              <th aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {resultat?.elements.map((notification) => (
              <tr key={notification.id}>
                <td>
                  {FORMAT_DATE.format(new Date(notification.dateEnvoi))}
                  <span className={styles.secondaire}>
                    {notification.tentatives} essai{notification.tentatives > 1 ? 's' : ''}
                  </span>
                </td>
                <td>
                  {notification.courrier && (
                    <Link href={`/courriers/${notification.courrier.id}`} className={styles.numero}>
                      {notification.courrier.numeroInterne}
                    </Link>
                  )}
                  <span className={styles.secondaire}>
                    {notification.courrier?.membre
                      ? `${notification.courrier.membre.prenom} ${notification.courrier.membre.nom} · `
                      : ''}
                    {notification.courrier?.societe.raisonSociale}
                  </span>
                </td>
                <td>{notification.destinataireEmail}</td>
                <td>{TYPE_NOTIFICATION_LABELS[notification.type]}</td>
                <td>
                  <PastilleEnvoi statut={notification.statutEnvoi} />
                  {notification.statutEnvoi === 'ECHEC' && notification.erreur && (
                    <span className={styles.erreur} title={notification.erreur}>
                      {notification.erreur}
                    </span>
                  )}
                </td>
                <td>
                  {notification.statutEnvoi !== 'ENVOYE' && (
                    <Bouton
                      taille="petite"
                      disabled={renvoiEnCours !== null}
                      onClick={() => renvoyer(notification)}
                    >
                      <Icone nom="renvoyer" taille={15} />
                      {renvoiEnCours === notification.id ? 'Envoi…' : 'Renvoyer'}
                    </Bouton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {resultat && resultat.total === 0 && (
          <div className={styles.vide}>
            {statut === 'ECHEC'
              ? 'Aucun email en échec. Tout est parti.'
              : 'Aucune notification pour le moment.'}
          </div>
        )}

        {resultat && resultat.total > resultat.taille && (
          <div className={styles.pied}>
            <span>{resultat.total} notifications</span>
            <div className={styles.pagination}>
              <button
                type="button"
                aria-label="Page précédente"
                disabled={numeroPage <= 1}
                onClick={() => setNumeroPage((p) => p - 1)}
              >
                <Icone nom="chevronGauche" taille={14} />
              </button>
              <span>
                {numeroPage} / {nombrePages}
              </span>
              <button
                type="button"
                aria-label="Page suivante"
                disabled={numeroPage >= nombrePages}
                onClick={() => setNumeroPage((p) => p + 1)}
              >
                <Icone nom="chevronDroite" taille={14} />
              </button>
            </div>
          </div>
        )}
      </Panneau>
    </>
  );
}
