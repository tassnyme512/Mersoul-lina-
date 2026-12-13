'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { chargerPhoto } from '@/services/courriersService';
import { chargerSignature, trouverRetrait, type Retrait } from '@/services/retraitsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { TYPE_PIECE_LABELS } from '@/shared/constants/labels';
import { Icone } from '@/shared/icones/Icone';
import { Alerte, Bouton, IconeTypeCourrier, Panneau } from '@/shared/ui';
import styles from './retraits.module.css';

const HEURE = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });
const DATE_HEURE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'medium' });

/** Image protégée (signature ou photo) : téléchargée avec le jeton, puis affichée depuis la mémoire. */
function useImageProtegee(charger: (() => Promise<Blob>) | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!charger) return;
    let adresse: string | null = null;
    charger()
      .then((image) => {
        adresse = URL.createObjectURL(image);
        setUrl(adresse);
      })
      .catch(() => setUrl(null));
    return () => {
      if (adresse) URL.revokeObjectURL(adresse);
    };
  }, [charger]);
  return url;
}

/**
 * Preuve de retrait (RET-04) : qui a retiré, quand (heure du serveur), avec quelle pièce, sa signature,
 * et si la confirmation est partie. Elle n'est plus modifiable (RG-7).
 */
export function PagePreuve({ id }: { id: string }) {
  const { utilisateur } = useAuth();
  const [retrait, setRetrait] = useState<Retrait | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    trouverRetrait(id)
      .then(setRetrait)
      .catch((e: Error) => setErreur(e.message));
  }, [id]);

  // Fonctions de chargement mémorisées : l'image n'est téléchargée qu'une fois.
  const chargerSignatureImage = useCallback(() => chargerSignature(id), [id]);
  const signature = useImageProtegee(retrait ? chargerSignatureImage : null);

  const premierAvecPhoto = retrait?.courriers.find((c) => c.photos.length > 0);
  const photoCourrierId = premierAvecPhoto?.id;
  const photoId = premierAvecPhoto?.photos[0].id;
  const chargerPhotoImage = useMemo(
    () => (photoCourrierId && photoId ? () => chargerPhoto(photoCourrierId, photoId) : null),
    [photoCourrierId, photoId],
  );
  const photo = useImageProtegee(chargerPhotoImage);

  if (erreur) return <Alerte>{erreur}</Alerte>;
  if (!retrait) return null;

  const date = new Date(retrait.dateHeure);
  const notifications = retrait.courriers.flatMap((c) => c.notifications);
  const envoyees = notifications.filter((n) => n.statutEnvoi === 'ENVOYE');
  const echecs = notifications.filter((n) => n.statutEnvoi === 'ECHEC');
  const premier = retrait.courriers[0];
  const destinataires = [...new Set(notifications.map((n) => n.destinataireEmail))];

  return (
    <Panneau className={styles.preuve}>
      <div className={styles.tampon} aria-label="Courrier remis">
        REMIS
      </div>
      <h1>{retrait.nomRetirant}</h1>

      <div className={styles.etiquettes}>
        {retrait.courriers.map((courrier) => (
          <Link key={courrier.id} href={`/courriers/${courrier.id}`}>
            <span>{courrier.numeroInterne}</span>
          </Link>
        ))}
        <span>{retrait.estMandataire ? 'Mandataire' : 'Destinataire'}</span>
        <span>
          {TYPE_PIECE_LABELS[retrait.typePiece]} ••{retrait.pieceDerniersCaracteres}
        </span>
        <span>{HEURE.format(date)}</span>
      </div>

      <div className={styles.preuveImages}>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element -- image protégée chargée avec le jeton (blob:) */}
          {signature && <img src={signature} alt={`Signature de ${retrait.nomRetirant}`} />}
          <figcaption style={{ color: 'var(--ml-text-secondary)' }}>Signé</figcaption>
        </figure>
        <figure className={styles.photo}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- photo protégée chargée avec le jeton (blob:)
            <img src={photo} alt="Photo de l'envoi" />
          ) : (
            <IconeTypeCourrier type={premier.type} taille={56} />
          )}
          <figcaption>
            {HEURE.format(date)} ·{' '}
            {premier.siteId && utilisateur?.sites.find((s) => s.id === premier.siteId)?.code} ·{' '}
            {premier.emplacement.code}
          </figcaption>
        </figure>
      </div>

      <div className={styles.details}>
        Remis le {DATE_HEURE.format(date)} par {retrait.agent.prenom} {retrait.agent.nom} · adresse
        IP {retrait.adresseIP}
      </div>

      {utilisateur?.role === 'RECEPTIONNISTE' && (
        <div className={styles.boutonLarge}>
          <Link href="/retraits" style={{ width: '100%' }}>
            <Bouton variante="primaire" taille="large">
              <Icone nom="scan" taille={18} />
              Scanner le QR code suivant
            </Bouton>
          </Link>
        </div>
      )}

      <div className={styles.confirmationEmail} aria-live="polite">
        {echecs.length > 0 ? (
          <>
            <Icone nom="alerte" taille={16} />
            <span>
              La confirmation n&apos;a pas pu partir.{' '}
              <Link href="/notifications">Voir les notifications</Link>
            </span>
          </>
        ) : envoyees.length === notifications.length && notifications.length > 0 ? (
          <>
            <Icone nom="coche" taille={16} />
            Confirmation envoyée à {destinataires.join(', ')}
          </>
        ) : (
          <>
            <Icone nom="horloge" taille={16} />
            Confirmation en cours d&apos;envoi à {destinataires.join(', ')}
          </>
        )}
      </div>
    </Panneau>
  );
}
