'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { loadPhoto, fixReceivedAt, findMail, type Mail } from '@/services/mailsService';
import {
  listNotifications,
  resendNotification,
  type Notification,
} from '@/services/notificationsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import type { MailStatus } from '@/shared/constants/enums';
import {
  MAIL_TYPE_LABELS,
  NOTIFICATION_TYPE_LABELS,
  ID_DOCUMENT_TYPE_LABELS,
} from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import {
  Alert,
  Age,
  Button,
  PageHeader,
  MailTypeIcon,
  Panel,
  SendBadge,
  StatusBadge,
} from '@/shared/ui';
import styles from './mails.module.css';

/** A mail waiting for pickup (validated, reminded or to return). */
const DELIVERABLE_STATUSES: MailStatus[] = ['NOTIFIED', 'REMINDED', 'TO_RETURN'];

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Detail of a mail. The actions (remind, hand over, incident) come with the next tasks. */
export function MailDetailPage({ id }: { id: string }) {
  const { user } = useAuth();
  const [mail, setMail] = useState<Mail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    findMail(id)
      .then(setMail)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <>
        <PageHeader title="Courrier" />
        <Alert>{error}</Alert>
      </>
    );
  }
  if (!mail) return null;

  const confidential =
    mail.type === 'DOCUMENT_CONFIDENTIAL' || mail.confidentiality === 'CONFIDENTIAL';
  const addressedTo = mail.member
    ? `${mail.member.firstName} ${mail.member.lastName}`
    : 'Toute la société';

  return (
    <>
      <PageHeader
        title={mail.internalNumber}
        subtitle={`Reçu le ${FORMAT_DATE.format(new Date(mail.receivedAt))} · enregistré par ${mail.registeredBy.firstName} ${mail.registeredBy.lastName}`}
        actions={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/mails">
              <Button>
                <Icon name="chevronLeft" />
                Tous les courriers
              </Button>
            </Link>
            {user?.role === 'RECEPTIONIST' && DELIVERABLE_STATUSES.includes(mail.status) && (
              <Link href={`/pickups/handover?mails=${mail.id}`}>
                <Button variant="primary">
                  <Icon name="person" size={16} />
                  Remettre ce courrier
                </Button>
              </Link>
            )}
          </div>
        }
      />

      <div className={styles.detail}>
        <Panel>
          <h2 className={styles.blockTitle}>Envoi</h2>
          <div className={styles.info}>
            <div className={styles.info}>
              <span>Statut</span>
              <StatusBadge status={mail.status} />
            </div>
            <div className={styles.info}>
              <span>Ancienneté</span>
              <Age receivedAt={mail.receivedAt} />
              {mail.returnPostponedUntil && (
                <span style={{ marginTop: 6 }}>
                  Retour reporté au {FORMAT_DATE.format(new Date(mail.returnPostponedUntil))}
                </span>
              )}
              {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN') &&
                !mail.pickup &&
                mail.status !== 'RETURNED' && (
                  <ReceivedAtCorrection mail={mail} onFixed={setMail} />
                )}
            </div>
            <div className={styles.info}>
              <span>Type</span>
              <b className={styles.type}>
                <MailTypeIcon type={mail.type} />
                {MAIL_TYPE_LABELS[mail.type]}
                {mail.priority === 'URGENT' && <span className={styles.urgent}>Urgent</span>}
              </b>
            </div>
            <div className={styles.info}>
              <span>Confidentialité</span>
              <b>{confidential ? 'Confidentiel' : 'Standard'}</b>
            </div>
            <div className={styles.info}>
              <span>Transporteur</span>
              <b>{mail.carrier?.name ?? 'Déposé à la main'}</b>
            </div>
            <div className={styles.info}>
              <span>Numéro de suivi</span>
              <b>{mail.trackingNumber ?? '—'}</b>
            </div>
            <div className={styles.info}>
              <span>Expéditeur</span>
              <b>{mail.sender ?? '—'}</b>
            </div>
            {!confidential && (
              <div className={styles.info}>
                <span>Description</span>
                <b>{mail.description ?? '—'}</b>
              </div>
            )}
            <div className={styles.info}>
              <span>Emplacement</span>
              <b className={styles.location}>
                <Icon name="pin" size={13} />
                {mail.location.code} · {mail.location.label}
              </b>
            </div>
            <div className={styles.info}>
              <span>Site</span>
              <b>{mail.site.name}</b>
            </div>
          </div>

          <h2 className={styles.blockTitle} style={{ marginTop: 28 }}>
            Photos
          </h2>
          {confidential ? (
            <p style={{ margin: 0, color: 'var(--ml-text-secondary)' }}>
              Document confidentiel : aucune photo.
            </p>
          ) : mail.photos.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ml-text-secondary)' }}>Aucune photo.</p>
          ) : (
            <div className={styles.photos}>
              {mail.photos.map((photo) => (
                <ProtectedPhoto key={photo.id} mailId={mail.id} photoId={photo.id} />
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <h2 className={styles.blockTitle}>Destinataire</h2>
          <div className={styles.info} style={{ gridTemplateColumns: '1fr' }}>
            <div className={styles.info}>
              <span>Pour</span>
              <b>{addressedTo}</b>
            </div>
            {mail.member && (
              <div className={styles.info}>
                <span>Email</span>
                <b>{mail.member.email}</b>
              </div>
            )}
            <div className={styles.info}>
              <span>Société</span>
              <b>{mail.company.companyName}</b>
            </div>
          </div>

          {mail.pickup && (
            <>
              <h2 className={styles.blockTitle} style={{ marginTop: 28 }}>
                Retrait
              </h2>
              <div className={styles.info} style={{ gridTemplateColumns: '1fr' }}>
                <div className={styles.info}>
                  <span>Remis à</span>
                  <b>
                    {mail.pickup.collectorName}
                    {mail.pickup.isProxy ? ' (mandataire)' : ''}
                  </b>
                </div>
                <div className={styles.info}>
                  <span>Le</span>
                  <b>{FORMAT_DATE.format(new Date(mail.pickup.dateTime))}</b>
                </div>
                <div className={styles.info}>
                  <span>Pièce vérifiée · remis par</span>
                  <b>
                    {ID_DOCUMENT_TYPE_LABELS[mail.pickup.idDocumentType]} ••
                    {mail.pickup.idDocumentLastChars} · {mail.pickup.agent.firstName}{' '}
                    {mail.pickup.agent.lastName}
                  </b>
                </div>
                <Link href={`/pickups/proof/${mail.pickup.id}`}>
                  <Button size="small">Voir la preuve de retrait</Button>
                </Link>
              </div>
            </>
          )}

          <h2 className={styles.blockTitle} style={{ marginTop: 28 }}>
            Notifications
          </h2>
          <NotificationHistory mailId={mail.id} />
        </Panel>
      </div>
    </>
  );
}

/**
 * Photos are not public: they are downloaded with the login token,
 * then displayed from the browser memory.
 */
function ProtectedPhoto({ mailId, photoId }: { mailId: string; photoId: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let address: string | null = null;
    loadPhoto(mailId, photoId)
      .then((image) => {
        address = URL.createObjectURL(image);
        setUrl(address);
      })
      .catch(() => setUrl(null));
    return () => {
      if (address) URL.revokeObjectURL(address);
    };
  }, [mailId, photoId]);

  // eslint-disable-next-line @next/next/no-img-element -- private image loaded with the token (blob:)
  return url ? <img src={url} alt="Photo de l'envoi" /> : null;
}

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Emails sent for this mail (NOT-03), with a "Resend" button if the send failed. */
function NotificationHistory({ mailId }: { mailId: string }) {
  const [notifications, setNotifications] = useState<Notification[] | null>(null);
  const [resending, setResending] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listNotifications({ mailId })
      .then((page) => !cancelled && setNotifications(page.elements))
      .catch(() => !cancelled && setNotifications([]));
    return () => {
      cancelled = true;
    };
  }, [mailId, version]);

  async function resend(id: string) {
    setResending(true);
    try {
      await resendNotification(id);
    } finally {
      setResending(false);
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
    <div className={styles.info} style={{ gridTemplateColumns: '1fr' }}>
      {notifications.map((notification) => (
        <div key={notification.id} className={styles.info}>
          <span>
            {NOTIFICATION_TYPE_LABELS[notification.type]} ·{' '}
            {SHORT_DATE_FORMAT.format(new Date(notification.sentAt))}
          </span>
          <SendBadge status={notification.sendStatus} />
          <span style={{ marginTop: 4 }}>{notification.recipientEmail}</span>
          {notification.sendStatus !== 'SENT' && (
            <Button size="small" disabled={resending} onClick={() => resend(notification.id)}>
              <Icon name="resend" size={15} />
              {resending ? 'Envoi…' : 'Renvoyer'}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

/** Value of a "date and time" field (local time of the computer) for a given instant. */
function toDateField(instant: Date) {
  const offset = instant.getTimezoneOffset() * 60_000;
  return new Date(instant.getTime() - offset).toISOString().slice(0, 16);
}

/**
 * Correction of the received date (manager, RG-2: manual correction reserved for the manager and logged).
 * Used after an input error; the reminders are recomputed from the new date.
 */
function ReceivedAtCorrection({ mail, onFixed }: { mail: Mail; onFixed: (c: Mail) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(() => toDateField(new Date(mail.receivedAt)));
  const [error, setError] = useState<string | null>(null);
  const [inProgress, setInProgress] = useState(false);

  async function save() {
    setInProgress(true);
    setError(null);
    try {
      onFixed(await fixReceivedAt(mail.id, new Date(value).toISOString()));
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Correction impossible.');
    } finally {
      setInProgress(false);
    }
  }

  if (!open) {
    return (
      <div style={{ marginTop: 8 }}>
        <Button size="small" onClick={() => setOpen(true)}>
          Corriger la date de réception
        </Button>
      </div>
    );
  }
  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <input
        type="datetime-local"
        aria-label="Nouvelle date de réception"
        value={value}
        max={toDateField(new Date())}
        onChange={(e) => setValue(e.target.value)}
        style={{
          padding: 8,
          borderRadius: 10,
          border: '1px solid var(--ml-hairline)',
          font: 'inherit',
        }}
      />
      {error && <Alert>{error}</Alert>}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button variant="primary" size="small" onClick={save} disabled={inProgress || !value}>
          {inProgress ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
        <Button size="small" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </div>
    </div>
  );
}
