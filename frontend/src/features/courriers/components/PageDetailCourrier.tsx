'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  chargerPhoto,
  corrigerDateReception,
  trouverCourrier,
  type Courrier,
} from '@/services/courriersService';
import {
  listerNotifications,
  renvoyerNotification,
  type Notification,
} from '@/services/notificationsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import type { StatutCourrier } from '@/shared/constants/enums';
import {
  TYPE_COURRIER_LABELS,
  TYPE_NOTIFICATION_LABELS,
  TYPE_PIECE_LABELS,
} from '@/shared/constants/labels';
import { Icone } from '@/shared/icones/Icone';
import {
  Alerte,
  Anciennete,
  Bouton,
  EnTetePage,
  IconeTypeCourrier,
  Panneau,
  PastilleEnvoi,
  PastilleStatut,
} from '@/shared/ui';
import styles from './courriers.module.css';

/** Un courrier qui attend son retrait (validé, relancé ou à retourner). */
const STATUTS_REMETTABLES: StatutCourrier[] = ['NOTIFIE', 'RELANCE', 'A_RETOURNER'];

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Fiche d'un courrier. Les actions (relancer, remettre, incident) arriveront avec les tâches suivantes. */
export function PageDetailCourrier({ id }: { id: string }) {
  const { utilisateur } = useAuth();
  const [courrier, setCourrier] = useState<Courrier | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    trouverCourrier(id)
      .then(setCourrier)
      .catch((e: Error) => setErreur(e.message));
  }, [id]);

  if (erreur) {
    return (
      <>
        <EnTetePage titre="Courrier" />
        <Alerte>{erreur}</Alerte>
      </>
    );
  }
  if (!courrier) return null;

  const confidentiel =
    courrier.type === 'DOCUMENT_CONFIDENTIEL' || courrier.confidentialite === 'CONFIDENTIEL';
  const pour = courrier.membre
    ? `${courrier.membre.prenom} ${courrier.membre.nom}`
    : 'Toute la société';

  return (
    <>
      <EnTetePage
        titre={courrier.numeroInterne}
        sousTitre={`Reçu le ${FORMAT_DATE.format(new Date(courrier.dateReception))} · enregistré par ${courrier.enregistrePar.prenom} ${courrier.enregistrePar.nom}`}
        actions={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/courriers">
              <Bouton>
                <Icone nom="chevronGauche" />
                Tous les courriers
              </Bouton>
            </Link>
            {utilisateur?.role === 'RECEPTIONNISTE' &&
              STATUTS_REMETTABLES.includes(courrier.statut) && (
                <Link href={`/retraits/remise?courriers=${courrier.id}`}>
                  <Bouton variante="primaire">
                    <Icone nom="personne" taille={16} />
                    Remettre ce courrier
                  </Bouton>
                </Link>
              )}
          </div>
        }
      />

      <div className={styles.detail}>
        <Panneau>
          <h2 className={styles.titreBloc}>Envoi</h2>
          <div className={styles.infos}>
            <div className={styles.info}>
              <span>Statut</span>
              <PastilleStatut statut={courrier.statut} />
            </div>
            <div className={styles.info}>
              <span>Ancienneté</span>
              <Anciennete dateReception={courrier.dateReception} />
              {courrier.retourReporteAu && (
                <span style={{ marginTop: 6 }}>
                  Retour reporté au {FORMAT_DATE.format(new Date(courrier.retourReporteAu))}
                </span>
              )}
              {(utilisateur?.role === 'MANAGER' || utilisateur?.role === 'SUPER_ADMIN') &&
                !courrier.retrait &&
                courrier.statut !== 'RETOURNE' && (
                  <CorrectionDate courrier={courrier} onCorrige={setCourrier} />
                )}
            </div>
            <div className={styles.info}>
              <span>Type</span>
              <b className={styles.type}>
                <IconeTypeCourrier type={courrier.type} />
                {TYPE_COURRIER_LABELS[courrier.type]}
                {courrier.priorite === 'URGENTE' && <span className={styles.urgent}>Urgent</span>}
              </b>
            </div>
            <div className={styles.info}>
              <span>Confidentialité</span>
              <b>{confidentiel ? 'Confidentiel' : 'Standard'}</b>
            </div>
            <div className={styles.info}>
              <span>Transporteur</span>
              <b>{courrier.transporteur?.nom ?? 'Déposé à la main'}</b>
            </div>
            <div className={styles.info}>
              <span>Numéro de suivi</span>
              <b>{courrier.numeroTracking ?? '—'}</b>
            </div>
            <div className={styles.info}>
              <span>Expéditeur</span>
              <b>{courrier.expediteur ?? '—'}</b>
            </div>
            {!confidentiel && (
              <div className={styles.info}>
                <span>Description</span>
                <b>{courrier.description ?? '—'}</b>
              </div>
            )}
            <div className={styles.info}>
              <span>Emplacement</span>
              <b className={styles.emplacement}>
                <Icone nom="epingle" taille={13} />
                {courrier.emplacement.code} · {courrier.emplacement.libelle}
              </b>
            </div>
            <div className={styles.info}>
              <span>Site</span>
              <b>{courrier.site.nom}</b>
            </div>
          </div>

          <h2 className={styles.titreBloc} style={{ marginTop: 28 }}>
            Photos
          </h2>
          {confidentiel ? (
            <p style={{ margin: 0, color: 'var(--ml-text-secondary)' }}>
              Document confidentiel : aucune photo.
            </p>
          ) : courrier.photos.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ml-text-secondary)' }}>Aucune photo.</p>
          ) : (
            <div className={styles.photos}>
              {courrier.photos.map((photo) => (
                <PhotoProtegee key={photo.id} courrierId={courrier.id} photoId={photo.id} />
              ))}
            </div>
          )}
        </Panneau>

        <Panneau>
          <h2 className={styles.titreBloc}>Destinataire</h2>
          <div className={styles.infos} style={{ gridTemplateColumns: '1fr' }}>
            <div className={styles.info}>
              <span>Pour</span>
              <b>{pour}</b>
            </div>
            {courrier.membre && (
              <div className={styles.info}>
                <span>Email</span>
                <b>{courrier.membre.email}</b>
              </div>
            )}
            <div className={styles.info}>
              <span>Société</span>
              <b>{courrier.societe.raisonSociale}</b>
            </div>
          </div>

          {courrier.retrait && (
            <>
              <h2 className={styles.titreBloc} style={{ marginTop: 28 }}>
                Retrait
              </h2>
              <div className={styles.infos} style={{ gridTemplateColumns: '1fr' }}>
                <div className={styles.info}>
                  <span>Remis à</span>
                  <b>
                    {courrier.retrait.nomRetirant}
                    {courrier.retrait.estMandataire ? ' (mandataire)' : ''}
                  </b>
                </div>
                <div className={styles.info}>
                  <span>Le</span>
                  <b>{FORMAT_DATE.format(new Date(courrier.retrait.dateHeure))}</b>
                </div>
                <div className={styles.info}>
                  <span>Pièce vérifiée · remis par</span>
                  <b>
                    {TYPE_PIECE_LABELS[courrier.retrait.typePiece]} ••
                    {courrier.retrait.pieceDerniersCaracteres} · {courrier.retrait.agent.prenom}{' '}
                    {courrier.retrait.agent.nom}
                  </b>
                </div>
                <Link href={`/retraits/preuve/${courrier.retrait.id}`}>
                  <Bouton taille="petite">Voir la preuve de retrait</Bouton>
                </Link>
              </div>
            </>
          )}

          <h2 className={styles.titreBloc} style={{ marginTop: 28 }}>
            Notifications
          </h2>
          <HistoriqueNotifications courrierId={courrier.id} />
        </Panneau>
      </div>
    </>
  );
}

/**
 * Les photos ne sont pas publiques : on les télécharge avec le jeton de connexion,
 * puis on les affiche depuis la mémoire du navigateur.
 */
function PhotoProtegee({ courrierId, photoId }: { courrierId: string; photoId: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let adresse: string | null = null;
    chargerPhoto(courrierId, photoId)
      .then((image) => {
        adresse = URL.createObjectURL(image);
        setUrl(adresse);
      })
      .catch(() => setUrl(null));
    return () => {
      if (adresse) URL.revokeObjectURL(adresse);
    };
  }, [courrierId, photoId]);

  // eslint-disable-next-line @next/next/no-img-element -- image privée chargée avec le jeton (blob:)
  return url ? <img src={url} alt="Photo de l'envoi" /> : null;
}

const FORMAT_DATE_COURT = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Emails envoyés pour ce courrier (NOT-03), avec un bouton « Renvoyer » si l'envoi a échoué. */
function HistoriqueNotifications({ courrierId }: { courrierId: string }) {
  const [notifications, setNotifications] = useState<Notification[] | null>(null);
  const [renvoiEnCours, setRenvoiEnCours] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let annule = false;
    listerNotifications({ courrierId })
      .then((page) => !annule && setNotifications(page.elements))
      .catch(() => !annule && setNotifications([]));
    return () => {
      annule = true;
    };
  }, [courrierId, version]);

  async function renvoyer(id: string) {
    setRenvoiEnCours(true);
    try {
      await renvoyerNotification(id);
    } finally {
      setRenvoiEnCours(false);
      setVersion((v) => v + 1);
    }
  }

  if (!notifications) return null;
  if (notifications.length === 0) {
    return (
      <p style={{ margin: 0, color: 'var(--ml-text-secondary)' }}>
        Aucune : le courrier n&apos;a pas encore été validé.
      </p>
    );
  }
  return (
    <div className={styles.infos} style={{ gridTemplateColumns: '1fr' }}>
      {notifications.map((notification) => (
        <div key={notification.id} className={styles.info}>
          <span>
            {TYPE_NOTIFICATION_LABELS[notification.type]} ·{' '}
            {FORMAT_DATE_COURT.format(new Date(notification.dateEnvoi))}
          </span>
          <PastilleEnvoi statut={notification.statutEnvoi} />
          <span style={{ marginTop: 4 }}>{notification.destinataireEmail}</span>
          {notification.statutEnvoi !== 'ENVOYE' && (
            <Bouton
              taille="petite"
              disabled={renvoiEnCours}
              onClick={() => renvoyer(notification.id)}
            >
              <Icone nom="renvoyer" taille={15} />
              {renvoiEnCours ? 'Envoi…' : 'Renvoyer'}
            </Bouton>
          )}
        </div>
      ))}
    </div>
  );
}

/** Valeur d'un champ « date et heure » (heure locale du poste) pour un instant donné. */
function versChampDate(instant: Date) {
  const decalage = instant.getTimezoneOffset() * 60_000;
  return new Date(instant.getTime() - decalage).toISOString().slice(0, 16);
}

/**
 * Correction de la date de réception (manager, RG-2 : correction manuelle réservée au manager et tracée).
 * Sert après une erreur de saisie ; les relances se recalculent à partir de la nouvelle date.
 */
function CorrectionDate({
  courrier,
  onCorrige,
}: {
  courrier: Courrier;
  onCorrige: (c: Courrier) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [valeur, setValeur] = useState(() => versChampDate(new Date(courrier.dateReception)));
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function enregistrer() {
    setEnCours(true);
    setErreur(null);
    try {
      onCorrige(await corrigerDateReception(courrier.id, new Date(valeur).toISOString()));
      setOuvert(false);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Correction impossible.');
    } finally {
      setEnCours(false);
    }
  }

  if (!ouvert) {
    return (
      <div style={{ marginTop: 8 }}>
        <Bouton taille="petite" onClick={() => setOuvert(true)}>
          Corriger la date de réception
        </Bouton>
      </div>
    );
  }
  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <input
        type="datetime-local"
        aria-label="Nouvelle date de réception"
        value={valeur}
        max={versChampDate(new Date())}
        onChange={(e) => setValeur(e.target.value)}
        style={{
          padding: 8,
          borderRadius: 10,
          border: '1px solid var(--ml-hairline)',
          font: 'inherit',
        }}
      />
      {erreur && <Alerte>{erreur}</Alerte>}
      <div style={{ display: 'flex', gap: 8 }}>
        <Bouton
          variante="primaire"
          taille="petite"
          onClick={enregistrer}
          disabled={enCours || !valeur}
        >
          {enCours ? 'Enregistrement…' : 'Enregistrer'}
        </Bouton>
        <Bouton taille="petite" onClick={() => setOuvert(false)}>
          Annuler
        </Bouton>
      </div>
    </div>
  );
}
