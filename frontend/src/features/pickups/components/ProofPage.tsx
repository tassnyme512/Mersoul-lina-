'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { loadPhoto } from '@/services/mailsService';
import { loadSignature, findPickup, type Pickup } from '@/services/pickupsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { ID_DOCUMENT_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, MailTypeIcon, Panel } from '@/shared/ui';
import { PickupSteps } from './PickupSteps';
import styles from './pickups.module.css';

const HOUR = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });
const DATE_TIME = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'medium' });

/** Protected image (signature or photo): downloaded with the token, then shown from memory. */
function useProtectedImage(load: (() => Promise<Blob>) | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!load) return;
    let address: string | null = null;
    load()
      .then((image) => {
        address = URL.createObjectURL(image);
        setUrl(address);
      })
      .catch(() => setUrl(null));
    return () => {
      if (address) URL.revokeObjectURL(address);
    };
  }, [load]);
  return url;
}

/**
 * Proof of pickup (RET-04): who collected, when (server time), with which ID document, their signature,
 * and whether the confirmation was sent. It can no longer be modified (RG-7).
 */
export function ProofPage({ id }: { id: string }) {
  const { user } = useAuth();
  const [pickup, setPickup] = useState<Pickup | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    findPickup(id)
      .then(setPickup)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  // Memoized loading functions: the image is downloaded only once.
  const loadSignatureImage = useCallback(() => loadSignature(id), [id]);
  const signature = useProtectedImage(pickup ? loadSignatureImage : null);

  const firstWithPhoto = pickup?.mails.find((c) => c.photos.length > 0);
  const photoMailId = firstWithPhoto?.id;
  const photoId = firstWithPhoto?.photos[0].id;
  const loadPhotoImage = useMemo(
    () => (photoMailId && photoId ? () => loadPhoto(photoMailId, photoId) : null),
    [photoMailId, photoId],
  );
  const photo = useProtectedImage(loadPhotoImage);

  if (error) return <Alert>{error}</Alert>;
  if (!pickup) return null;

  const date = new Date(pickup.dateTime);
  const notifications = pickup.mails.flatMap((c) => c.notifications);
  const sent = notifications.filter((n) => n.sendStatus === 'SENT');
  const failures = notifications.filter((n) => n.sendStatus === 'FAILED');
  const first = pickup.mails[0];
  const recipients = [...new Set(notifications.map((n) => n.recipientEmail))];

  return (
    <>
      <PickupSteps current={5} />
      <Panel className={styles.proof}>
        <div className={styles.stamp} aria-label="Courrier remis">
          REMIS
        </div>
        <h1>{pickup.collectorName}</h1>

        <div className={styles.labels}>
          {pickup.mails.map((mail) => (
            <Link key={mail.id} href={`/mails/${mail.id}`}>
              <span>{mail.internalNumber}</span>
            </Link>
          ))}
          <span>{pickup.isProxy ? 'Mandataire' : 'Destinataire'}</span>
          <span>
            {ID_DOCUMENT_TYPE_LABELS[pickup.idDocumentType]} ••{pickup.idDocumentLastChars}
          </span>
          <span>{HOUR.format(date)}</span>
        </div>

        <div className={styles.proofImages}>
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element -- protected image loaded with the token (blob:) */}
            {signature && <img src={signature} alt={`Signature de ${pickup.collectorName}`} />}
            <figcaption style={{ color: 'var(--ml-text-secondary)' }}>Signé</figcaption>
          </figure>
          <figure className={styles.photo}>
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- protected photo loaded with the token (blob:)
              <img src={photo} alt="Photo de l'envoi" />
            ) : (
              <MailTypeIcon type={first.type} size={56} />
            )}
            <figcaption>
              {HOUR.format(date)} ·{' '}
              {first.siteId && user?.sites.find((s) => s.id === first.siteId)?.code} ·{' '}
              {first.location.code}
            </figcaption>
          </figure>
        </div>

        <div className={styles.details}>
          Remis le {DATE_TIME.format(date)} par {pickup.agent.firstName} {pickup.agent.lastName} ·
          adresse IP {pickup.ipAddress}
        </div>

        {user?.role === 'RECEPTIONIST' && (
          <div className={styles.wideButton}>
            <Link href="/pickups" style={{ width: '100%' }}>
              <Button variant="primary" size="large">
                <Icon name="scan" size={18} />
                Scanner le QR code suivant
              </Button>
            </Link>
          </div>
        )}

        <div className={styles.confirmationEmail} aria-live="polite">
          {failures.length > 0 ? (
            <>
              <Icon name="alert" size={16} />
              <span>
                La confirmation n&apos;a pas pu partir.{' '}
                <Link href="/notifications">Voir les notifications</Link>
              </span>
            </>
          ) : sent.length === notifications.length && notifications.length > 0 ? (
            <>
              <Icon name="check" size={16} />
              Confirmation envoyée à {recipients.join(', ')}
            </>
          ) : (
            <>
              <Icon name="clock" size={16} />
              Confirmation en cours d&apos;envoi à {recipients.join(', ')}
            </>
          )}
        </div>
      </Panel>
    </>
  );
}
