'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { chargerPhoto, trouverCourrier, type Courrier } from '@/services/courriersService';
import { TYPE_COURRIER_LABELS } from '@/shared/constants/labels';
import { Icone } from '@/shared/icones/Icone';
import {
  Alerte,
  Anciennete,
  Bouton,
  EnTetePage,
  IconeTypeCourrier,
  Panneau,
  PastilleStatut,
} from '@/shared/ui';
import styles from './courriers.module.css';

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Fiche d'un courrier. Les actions (relancer, remettre, incident) arriveront avec les tâches suivantes. */
export function PageDetailCourrier({ id }: { id: string }) {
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
          <Link href="/courriers">
            <Bouton>
              <Icone nom="chevronGauche" />
              Tous les courriers
            </Bouton>
          </Link>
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
