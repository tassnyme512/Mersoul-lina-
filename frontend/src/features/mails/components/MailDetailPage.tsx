'use client';

import { useEffect, useState, type ReactNode } from 'react';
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

/** Detail of a mail: its information on the left, its history as a timeline on the right. */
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
  const canFixDate =
    (user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN') &&
    !mail.pickup &&
    mail.status !== 'RETURNED';

  return (
    <>
      <PageHeader
        title={mail.internalNumber}
        subtitle={`Reçu le ${FORMAT_DATE.format(new Date(mail.receivedAt))} · ${mail.site.name}`}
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
        <Panel className={styles.sheet}>
          {/* Summary: type, status, age, location */}
          <div className={styles.summary}>
            <span className={styles.type}>
              <MailTypeIcon type={mail.type} />
              {MAIL_TYPE_LABELS[mail.type]}
            </span>
            {mail.priority === 'URGENT' && <span className={styles.urgent}>Urgent</span>}
            {confidential && (
              <span className={styles.confidential}>
                <Icon name="lock" size={13} />
                Confidentiel
              </span>
            )}
            <StatusBadge status={mail.status} />
            <Age receivedAt={mail.receivedAt} />
            <span className={styles.location}>
              <Icon name="pin" size={13} />
              {mail.location.code} · {mail.location.label}
            </span>
          </div>

          <section className={styles.group} aria-labelledby="destinataire">
            <h2 id="destinataire" className={styles.blockTitle}>
              Destinataire
            </h2>
            <dl className={styles.rows}>
              <Row label="Pour">{addressedTo}</Row>
              {mail.member && <Row label="Email">{mail.member.email}</Row>}
              <Row label="Société">{mail.company.companyName}</Row>
            </dl>
          </section>

          <section className={styles.group} aria-labelledby="transport">
            <h2 id="transport" className={styles.blockTitle}>
              Transport
            </h2>
            <dl className={styles.rows}>
              <Row label="Transporteur">{mail.carrier?.name ?? 'Déposé à la main'}</Row>
              <Row label="N° de suivi">{mail.trackingNumber ?? '—'}</Row>
              {mail.carrier && (
                <Row label="N° du livreur">
                  {mail.driverPhone ? (
                    <a href={`tel:${mail.driverPhone}`}>{mail.driverPhone}</a>
                  ) : (
                    '—'
                  )}
                </Row>
              )}
              <Row label="Expéditeur">{mail.sender ?? '—'}</Row>
              {!confidential && <Row label="Description">{mail.description ?? '—'}</Row>}
            </dl>
          </section>

          <section className={styles.group} aria-labelledby="photos">
            <h2 id="photos" className={styles.blockTitle}>
              Photos
            </h2>
            {confidential ? (
              <p className={styles.muted}>Document confidentiel : aucune photo.</p>
            ) : mail.photos.length === 0 ? (
              <p className={styles.muted}>Aucune photo.</p>
            ) : (
              <div className={styles.photos}>
                {mail.photos.map((photo) => (
                  <ProtectedPhoto key={photo.id} mailId={mail.id} photoId={photo.id} />
                ))}
              </div>
            )}
          </section>

          {mail.returnPostponedUntil && (
            <p className={styles.notice}>
              <Icon name="clock" size={16} />
              Retour reporté : le courrier est gardé jusqu&apos;au{' '}
              {FORMAT_DATE.format(new Date(mail.returnPostponedUntil))}.
            </p>
          )}
          {canFixDate && <ReceivedAtCorrection mail={mail} onFixed={setMail} />}
        </Panel>

        <Panel className={styles.sheet}>
          <h2 className={styles.blockTitle}>Historique</h2>
          <History mail={mail} />
        </Panel>
      </div>
    </>
  );
}

/** One "label / value" line of the detail. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.rowLine}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

/**
 * Timeline of the mail: received, emails sent (NOT-03, with "Renvoyer" if a send failed), handover.
 * What happened is drawn in full, what is still planned with a dashed line.
 */
function History({ mail }: { mail: Mail }) {
  const [notifications, setNotifications] = useState<Notification[] | null>(null);
  const [resending, setResending] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listNotifications({ mailId: mail.id })
      .then((page) => !cancelled && setNotifications(page.elements))
      .catch(() => !cancelled && setNotifications([]));
    return () => {
      cancelled = true;
    };
  }, [mail.id, version]);

  async function resend(id: string) {
    setResending(true);
    try {
      await resendNotification(id);
    } finally {
      setResending(false);
      setVersion((v) => v + 1);
    }
  }

  // Oldest first, like the rest of the timeline.
  const sent = [...(notifications ?? [])].sort(
    (a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt),
  );
  const waiting = DELIVERABLE_STATUSES.includes(mail.status);

  return (
    <ol className={styles.timeline}>
      <li data-state="done">
        <b>Reçu à l&apos;accueil</b>
        <small>
          {SHORT_DATE_FORMAT.format(new Date(mail.receivedAt))} · par {mail.registeredBy.firstName}{' '}
          {mail.registeredBy.lastName} · rangé en {mail.location.code}
        </small>
      </li>

      {sent.map((notification) => (
        <li key={notification.id} data-state="done">
          <b>{NOTIFICATION_TYPE_LABELS[notification.type]}</b>
          <small>
            {SHORT_DATE_FORMAT.format(new Date(notification.sentAt))} ·{' '}
            {notification.recipientEmail}
          </small>
          <span className={styles.timelineActions}>
            <SendBadge status={notification.sendStatus} />
            {notification.sendStatus !== 'SENT' && (
              <Button size="small" disabled={resending} onClick={() => resend(notification.id)}>
                <Icon name="resend" size={15} />
                {resending ? 'Envoi…' : 'Renvoyer'}
              </Button>
            )}
          </span>
        </li>
      ))}
      {notifications && sent.length === 0 && mail.status === 'RECEIVED' && (
        <li data-state="planned">
          <b>Notification de l&apos;arrivée</b>
          <small>Envoyée quand le courrier est validé</small>
        </li>
      )}

      {mail.pickup ? (
        <li data-state="done">
          <b>
            Remis à {mail.pickup.collectorName}
            {mail.pickup.isProxy ? ' (mandataire)' : ''}
          </b>
          <small>
            {SHORT_DATE_FORMAT.format(new Date(mail.pickup.dateTime))} ·{' '}
            {ID_DOCUMENT_TYPE_LABELS[mail.pickup.idDocumentType]} ••
            {mail.pickup.idDocumentLastChars} · remis par {mail.pickup.agent.firstName}{' '}
            {mail.pickup.agent.lastName}
          </small>
          <Link href={`/pickups/proof/${mail.pickup.id}`} className={styles.timelineLink}>
            Voir la preuve de retrait
          </Link>
        </li>
      ) : mail.status === 'RETURNED' ? (
        <li data-state="done">
          <b>Retourné à l&apos;expéditeur</b>
          <small>Le courrier n&apos;a pas été retiré à temps</small>
        </li>
      ) : (
        <>
          <li data-state="planned">
            <b>Remise au comptoir</b>
            <small>{waiting ? 'En attente du destinataire' : 'Après la notification'}</small>
          </li>
          {mail.returnPostponedUntil && (
            <li data-state="planned">
              <b>Retour proposé</b>
              <small>
                À partir du {SHORT_DATE_FORMAT.format(new Date(mail.returnPostponedUntil))}
              </small>
            </li>
          )}
        </>
      )}
    </ol>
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
      <div className={styles.correction}>
        <span>Erreur sur la date de réception ?</span>
        <Button size="small" onClick={() => setOpen(true)}>
          Corriger la date de réception
        </Button>
      </div>
    );
  }
  return (
    <div className={styles.correction}>
      <span>Nouvelle date de réception (les relances sont recalculées)</span>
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
