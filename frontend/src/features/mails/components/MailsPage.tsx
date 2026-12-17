'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { countMails, listMails, type Counters, type Mail } from '@/services/mailsService';
import type { Page } from '@/services/referenceDataService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { MailStatus } from '@/shared/constants/enums';
import { Icon } from '@/shared/icons/Icon';
import {
  Alert,
  Age,
  TYPE_APPEARANCE,
  Avatar,
  Button,
  Field,
  PageHeader,
  MailTypeIcon,
  Panel,
  StatusBadge,
  Chip,
} from '@/shared/ui';
import styles from './mails.module.css';

/** Filter badges, in the mockup order. */
const FILTERS: { status: MailStatus | null; label: string }[] = [
  { status: null, label: 'Tous' },
  { status: 'RECEIVED', label: 'Reçus' },
  { status: 'NOTIFIED', label: 'Notifiés' },
  { status: 'REMINDED', label: 'Relancés' },
  { status: 'TO_RETURN', label: 'À retourner' },
  { status: 'PICKED_UP', label: 'Retirés' },
  { status: 'RETURNED', label: 'Retournés' },
];

/** "Mail" screen: search, filter by status, paginated table. */
export function MailsPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const router = useRouter();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const siteName = user?.sites
    .find((s) => s.id === siteId)
    ?.name.replace(/^Startup Village\s+/i, '');

  const [status, setStatus] = useState<MailStatus | null>(null);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [result, setResult] = useState<Page<Mail> | null>(null);
  const [counters, setCounters] = useState<Counters | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The search starts 300 ms after the last keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input.trim());
      setPageNumber(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    let cancelled = false;
    listMails({ siteId, status: status ?? undefined, search, page: pageNumber })
      .then((page) => {
        if (cancelled) return;
        setResult(page);
        setError(null);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId, status, search, pageNumber]);

  useEffect(() => {
    countMails(siteId)
      .then(setCounters)
      .catch(() => setCounters(null));
  }, [siteId]);

  const pageCount = result ? Math.max(1, Math.ceil(result.total / result.size)) : 1;
  const first = result && result.total > 0 ? (result.page - 1) * result.size + 1 : 0;
  const last = result ? Math.min(result.page * result.size, result.total) : 0;

  return (
    <>
      <PageHeader
        title="Courriers"
        subtitle={`${counters?.pending ?? '…'} en attente · ${siteName ? `site ${siteName}` : 'tous les sites'}`}
        actions={
          user?.role === 'RECEPTIONIST' && (
            <Link href="/reception">
              <Button variant="primary">
                <Icon name="plus" />
                Nouveau courrier
              </Button>
            </Link>
          )
        }
      />

      <Panel className={styles.filters}>
        <div className={styles.search}>
          <Field
            label="Rechercher"
            icon="search"
            placeholder="Numéro, destinataire, société ou suivi"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </div>
        <div
          role="group"
          aria-label="Filtrer par statut"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignSelf: 'flex-end' }}
        >
          {FILTERS.map((filter) => (
            <Chip
              key={filter.label}
              active={status === filter.status}
              counter={filter.status ? counters?.byStatus[filter.status] : counters?.total}
              onClick={() => {
                setStatus(filter.status);
                setPageNumber(1);
              }}
            >
              {filter.label}
            </Chip>
          ))}
        </div>
      </Panel>

      {error && <Alert>{error}</Alert>}

      <Panel className={styles.table}>
        <table>
          <thead>
            <tr>
              <th>Numéro</th>
              <th>Destinataire</th>
              <th>Type</th>
              <th>Emplacement</th>
              <th>Ancienneté</th>
              <th>Statut</th>
              <th aria-label="Ouvrir" />
            </tr>
          </thead>
          <tbody>
            {result?.elements.map((mail) => (
              <tr
                key={mail.id}
                className={styles.row}
                onClick={() => router.push(`/mails/${mail.id}`)}
              >
                <td>
                  <Link href={`/mails/${mail.id}`} className={styles.number}>
                    {mail.internalNumber}
                  </Link>
                  {mail.priority === 'URGENT' && <span className={styles.urgent}>Urgent</span>}
                </td>
                <td>
                  <div className={styles.person}>
                    {mail.member ? (
                      <Avatar firstName={mail.member.firstName} lastName={mail.member.lastName} />
                    ) : (
                      <Avatar
                        firstName={mail.company.companyName}
                        lastName={mail.company.companyName.split(' ')[1] ?? ''}
                      />
                    )}
                    <div>
                      <b>
                        {mail.member
                          ? `${mail.member.firstName} ${mail.member.lastName}`
                          : mail.company.companyName}
                      </b>
                      <small>{mail.member ? mail.company.companyName : 'Toute la société'}</small>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={styles.type}>
                    <MailTypeIcon type={mail.type} />
                    {TYPE_APPEARANCE[mail.type].shortLabel}
                  </span>
                </td>
                <td>
                  <span className={styles.location}>
                    <Icon name="pin" size={13} />
                    {mail.location.code}
                  </span>
                </td>
                <td>
                  <Age receivedAt={mail.receivedAt} />
                </td>
                <td>
                  <StatusBadge status={mail.status} />
                </td>
                <td className={styles.chevron}>
                  <Icon name="chevronRight" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {result && result.total === 0 && (
          <div className={styles.emptyState}>
            {search || status
              ? 'Aucun courrier ne correspond à ces critères.'
              : 'Aucun courrier pour le moment.'}
          </div>
        )}

        {result && result.total > 0 && (
          <div className={styles.footer}>
            <span>
              {first} à {last} sur {result.total}
            </span>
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
