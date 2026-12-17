'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  countNotifications,
  listNotifications,
  resendNotification,
  type Notification,
} from '@/services/notificationsService';
import type { Page } from '@/services/referenceDataService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { SendStatus } from '@/shared/constants/enums';
import { NOTIFICATION_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, PageHeader, Panel, SendBadge, Chip } from '@/shared/ui';
import styles from './notifications.module.css';

const FILTERS: { status: SendStatus | null; label: string }[] = [
  { status: null, label: 'Toutes' },
  { status: 'FAILED', label: 'En échec' },
  { status: 'PENDING', label: 'En attente' },
  { status: 'SENT', label: 'Envoyées' },
];

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Notification history (NOT-03): each email, its recipient, its date and its send status.
 * A failed email can be resent by hand.
 */
export function NotificationsPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const siteName = user?.sites
    .find((s) => s.id === siteId)
    ?.name.replace(/^Startup Village\s+/i, '');

  const [status, setStatus] = useState<SendStatus | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [result, setResult] = useState<Page<Notification> | null>(null);
  const [counters, setCounters] = useState<{ failures: number; pending: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    listNotifications({ siteId, status: status ?? undefined, page: pageNumber })
      .then((page) => !cancelled && (setResult(page), setError(null)))
      .catch((e: Error) => !cancelled && setError(e.message));
    countNotifications(siteId)
      .then((c) => !cancelled && setCounters(c))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [siteId, status, pageNumber, version]);

  async function resend(notification: Notification) {
    setResending(notification.id);
    try {
      const resendResult = await resendNotification(notification.id);
      if (resendResult.sendStatus === 'FAILED') {
        setError(`L'email n'est toujours pas parti : ${resendResult.error ?? 'erreur inconnue'}.`);
      } else {
        setError(null);
      }
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Le renvoi a échoué.');
    } finally {
      setResending(null);
    }
  }

  const pageCount = result ? Math.max(1, Math.ceil(result.total / result.size)) : 1;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={`Emails envoyés aux destinataires · ${siteName ? `site ${siteName}` : 'tous les sites'}`}
      />

      <Panel className={styles.filters}>
        {FILTERS.map((filter) => (
          <Chip
            key={filter.label}
            active={status === filter.status}
            counter={
              filter.status === 'FAILED'
                ? counters?.failures
                : filter.status === 'PENDING'
                  ? counters?.pending
                  : undefined
            }
            onClick={() => {
              setStatus(filter.status);
              setPageNumber(1);
            }}
          >
            {filter.label}
          </Chip>
        ))}
      </Panel>

      {error && <Alert>{error}</Alert>}

      <Panel className={styles.table}>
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
            {result?.elements.map((notification) => (
              <tr key={notification.id}>
                <td>
                  {FORMAT_DATE.format(new Date(notification.sentAt))}
                  <span className={styles.secondary}>
                    {notification.attempts} essai{notification.attempts > 1 ? 's' : ''}
                  </span>
                </td>
                <td>
                  {notification.mail && (
                    <Link href={`/mails/${notification.mail.id}`} className={styles.number}>
                      {notification.mail.internalNumber}
                    </Link>
                  )}
                  <span className={styles.secondary}>
                    {notification.mail?.member
                      ? `${notification.mail.member.firstName} ${notification.mail.member.lastName} · `
                      : ''}
                    {notification.mail?.company.companyName}
                  </span>
                </td>
                <td>{notification.recipientEmail}</td>
                <td>{NOTIFICATION_TYPE_LABELS[notification.type]}</td>
                <td>
                  <SendBadge status={notification.sendStatus} />
                  {notification.sendStatus === 'FAILED' && notification.error && (
                    <span className={styles.error} title={notification.error}>
                      {notification.error}
                    </span>
                  )}
                </td>
                <td>
                  {notification.sendStatus !== 'SENT' && (
                    <Button
                      size="small"
                      disabled={resending !== null}
                      onClick={() => resend(notification)}
                    >
                      <Icon name="resend" size={15} />
                      {resending === notification.id ? 'Envoi…' : 'Renvoyer'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {result && result.total === 0 && (
          <div className={styles.empty}>
            {status === 'FAILED'
              ? 'Aucun email en échec. Tout est parti.'
              : 'Aucune notification pour le moment.'}
          </div>
        )}

        {result && result.total > result.size && (
          <div className={styles.footer}>
            <span>{result.total} notifications</span>
            <div className={styles.pagination}>
              <button
                type="button"
                aria-label="Page précédente"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => p - 1)}
              >
                <Icon name="chevronLeft" size={14} />
              </button>
              <span>
                {pageNumber} / {pageCount}
              </span>
              <button
                type="button"
                aria-label="Page suivante"
                disabled={pageNumber >= pageCount}
                onClick={() => setPageNumber((p) => p + 1)}
              >
                <Icon name="chevronRight" size={14} />
              </button>
            </div>
          </div>
        )}
      </Panel>
    </>
  );
}
