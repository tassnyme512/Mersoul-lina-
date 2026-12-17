'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listMails, type Mail } from '@/services/mailsService';
import { loadIndicators, type Indicators } from '@/services/dashboardService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { MAIL_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import {
  Alert,
  Age,
  Avatar,
  Button,
  SegmentedControl,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { downloadCsv } from '@/shared/utils/csv';
import { Ring, Curve, Donut, Histogram, Breakdown, type Part } from './Charts';
import {
  CompanyAvatar,
  Ranking,
  TodoRow,
  exportIndicators,
  shortName,
  runSentence,
} from './common';
import styles from './dashboard.module.css';

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Status colors: the same cues as the badges and the age. */
export const STATUS_PARTS = [
  { key: 'RECEIVED', label: 'Reçu', color: 'var(--ml-lavender)' },
  { key: 'NOTIFIED', label: 'Notifié', color: 'var(--ml-indigo)' },
  { key: 'REMINDED', label: 'Relancé', color: 'var(--ml-age-3)' },
  { key: 'TO_RETURN', label: 'À retourner', color: 'var(--ml-age-15)' },
] as const;

/** "3 h de moins que le mois dernier". */
function monthComparison(current: number | null, precedent: number | null) {
  if (current === null || precedent === null)
    return 'Pas encore de comparaison avec le mois dernier';
  const gap = Math.round(current - precedent);
  if (gap === 0) return 'Comme le mois dernier';
  return `${Math.abs(gap)} h de ${gap < 0 ? 'moins' : 'plus'} que le mois dernier`;
}

/**
 * Dashboard of a site (DASH-01 to DASH-04, US-09):
 * what is waiting at the front desk, the pickup speed, the volume received and what is left to handle.
 */
export function DashboardPage({ siteId }: { siteId: string }) {
  const { user } = useAuth();
  const { selectSite } = useSite();
  const siteName = shortName(user?.sites.find((s) => s.id === siteId)?.name ?? '');
  const [data, setData] = useState<{
    siteId: string;
    indicators: Indicators;
    last: Mail[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<'7' | '30'>('30');
  const [today] = useState(() => LONG_DATE.format(new Date()));

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadIndicators(siteId), listMails({ siteId })])
      .then(
        ([indicators, page]) =>
          !cancelled && setData({ siteId, indicators, last: page.elements.slice(0, 5) }),
      )
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const i = data?.siteId === siteId ? data.indicators : null;
  const last = data?.siteId === siteId ? data.last : [];
  const days = i ? i.volume.perDay.slice(period === '7' ? -7 : -30) : [];
  const periodTotal = days.reduce((s, j) => s + j.total, 0);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const statusParts: Part[] = STATUS_PARTS.map((p) => ({
    ...p,
    value: i?.pending.byStatus[p.key] ?? 0,
  }));
  const pickupParts: Part[] = i
    ? [
        {
          key: '24',
          label: 'Sous 24 h',
          value: i.pickup.within24hShare ?? 0,
          color: 'var(--ml-indigo)',
        },
        {
          key: '48',
          label: 'De 24 à 48 h',
          value: (i.pickup.within48hShare ?? 0) - (i.pickup.within24hShare ?? 0),
          color: 'var(--ml-lavender)',
        },
        {
          key: 'plus',
          label: 'Après 48 h',
          value: i.pickup.after48hShare ?? 0,
          color: 'var(--ml-age-3)',
        },
      ]
    : [];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Tableau de bord"
        subtitle={`Site de ${siteName} · ${today}`}
        actions={
          <>
            {isSuperAdmin && (
              <Button variant="secondary" onClick={() => selectSite('all')}>
                <Icon name="chevronLeft" /> Tous les sites
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={!i}
              onClick={() =>
                i &&
                downloadCsv(
                  `tableau-de-bord-${siteName}-${i.generatedAt.slice(0, 10)}.csv`,
                  exportIndicators(i),
                )
              }
            >
              <Icon name="download" /> Exporter en CSV
            </Button>
          </>
        }
      />

      {error && <Alert>{error}</Alert>}

      <div className={styles.topRow}>
        {/* DASH-02 : courriers en attente */}
        <Panel className={styles.hero}>
          <div className={styles.heroHead}>
            <div>
              <h2 className={styles.heroTitle}>Courriers en attente</h2>
              <p className={styles.heroFigure}>{i?.pending.total ?? '—'}</p>
              <p className={styles.heroDetail}>
                dont <b>{i?.pending.over7Days ?? 0}</b> de plus de 7 jours
              </p>
            </div>
            {i?.pickup.within48hShare != null && (
              <div className={styles.heroRing}>
                <Ring percentage={i.pickup.within48hShare} />
                <span>retirés sous 48 h</span>
              </div>
            )}
          </div>
          {i && <Curve points={i.pending.curve} />}
          <div className={styles.heroFooter}>
            <span>14 derniers jours</span>
            {i && (
              <b>
                {i.pending.sinceYesterday === 0
                  ? 'Comme hier'
                  : `${i.pending.sinceYesterday > 0 ? '+' : '−'}${Math.abs(i.pending.sinceYesterday)} depuis hier`}
              </b>
            )}
          </div>
        </Panel>

        {/* DASH-03 : temps moyen de retrait */}
        <Panel className={styles.card}>
          <h2 className={styles.cardTitle}>Temps moyen de retrait</h2>
          <p className={styles.figure}>
            {i?.pickup.averageHours != null ? Math.round(i.pickup.averageHours) : '—'}
            <span>
              {i?.pickup.averageHours != null && Math.round(i.pickup.averageHours) < 2
                ? 'heure'
                : 'heures'}
            </span>
          </p>
          <p className={styles.detail}>
            {i ? monthComparison(i.pickup.averageHours, i.pickup.previousMonthAverageHours) : ' '}
          </p>
          <Breakdown parts={pickupParts} />
          <div className={styles.breakdownLegend}>
            {pickupParts.map((p) => (
              <span key={p.key}>
                <i style={{ background: p.color }} /> {p.label} <b>{p.value} %</b>
              </span>
            ))}
          </div>
          <p className={styles.note}>
            Sur {i?.pickup.count30Days ?? 0} retrait
            {(i?.pickup.count30Days ?? 0) > 1 ? 's' : ''} des 30 derniers jours
          </p>
        </Panel>

        {/* Breakdown by status */}
        <Panel className={styles.card}>
          <h2 className={styles.cardTitle}>Courriers par statut</h2>
          <Donut parts={statusParts} center={i?.pending.total ?? '—'} centerSub="en attente" />
        </Panel>
      </div>

      <div className={styles.middleRow}>
        {/* DASH-01: volume received */}
        <Panel className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.sectionTitle}>Volume reçu</h2>
            <SegmentedControl
              label="Période"
              value={period}
              onChange={setPeriod}
              options={[
                { value: '7', label: '7 j' },
                { value: '30', label: '30 j' },
              ]}
            />
          </div>
          <p className={styles.volumeFigure}>
            {periodTotal}
            <span>
              courriers sur {period} jours ·{' '}
              {(periodTotal / Number(period)).toLocaleString('fr-FR', {
                maximumFractionDigits: 1,
              })}{' '}
              par jour
            </span>
          </p>
          {i && (
            <Histogram
              days={days.map((j) => j.day)}
              series={[
                {
                  key: 'total',
                  label: 'Reçus',
                  color: 'var(--ml-indigo)',
                  softColor: '#c9cbf2',
                },
              ]}
              value={(index) => days[index].total}
              highlight
            />
          )}
        </Panel>

        <Panel className={styles.card}>
          <h2 className={styles.sectionTitle}>À traiter</h2>
          <ul className={styles.toHandle}>
            <TodoRow
              icon="returnArrow"
              tone="danger"
              text={
                <>
                  <b>{i?.toHandle.returnsToValidate ?? 0}</b> retour
                  {(i?.toHandle.returnsToValidate ?? 0) > 1 ? 's' : ''} à valider
                </>
              }
              action="Valider"
              link="/reminders"
              principal={(i?.toHandle.returnsToValidate ?? 0) > 0}
            />
            <TodoRow
              icon="alert"
              tone="attention"
              text={
                <>
                  <b>{i?.toHandle.alerts ?? 0}</b> alerte
                  {(i?.toHandle.alerts ?? 0) > 1 ? 's' : ''} J+10
                </>
              }
              action="Voir"
              link="/reminders"
            />
            <TodoRow
              icon="email"
              tone="indigo"
              text={
                <>
                  <b>{i?.toHandle.failedEmails ?? 0}</b> email
                  {(i?.toHandle.failedEmails ?? 0) > 1 ? 's' : ''} non envoyé
                  {(i?.toHandle.failedEmails ?? 0) > 1 ? 's' : ''}
                </>
              }
              action="Voir"
              link="/notifications"
            />
          </ul>
          <p className={styles.task}>
            <Icon name="history" size={16} /> {runSentence(i?.toHandle.lastReminderRun ?? null)}
          </p>
        </Panel>
      </div>

      <div className={styles.bottomRow}>
        {/* DASH-04: companies by volume */}
        <Panel className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.sectionTitle}>Sociétés</h2>
            <span className={styles.note}>30 jours</span>
          </div>
          <Ranking companies={i?.companies ?? []} withAvatar />
        </Panel>

        <Panel className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.sectionTitle}>Derniers courriers</h2>
            <Link href="/mails" className={styles.subtleLink}>
              Tout voir
            </Link>
          </div>
          {last.length === 0 ? (
            <p className={styles.empty}>Aucun courrier pour l’instant.</p>
          ) : (
            <div className={styles.scrollTable}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Destinataire</th>
                    <th>Type</th>
                    <th>Emplacement</th>
                    <th>Reçu</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {last.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/mails/${c.id}`} className={styles.number}>
                          {c.internalNumber}
                        </Link>
                      </td>
                      <td>
                        <span className={styles.recipient}>
                          {c.member ? (
                            <Avatar firstName={c.member.firstName} lastName={c.member.lastName} />
                          ) : (
                            <CompanyAvatar name={c.company.companyName} />
                          )}
                          <b>
                            {c.member
                              ? `${c.member.firstName} ${c.member.lastName}`
                              : c.company.companyName}
                          </b>
                          {c.member && <span>{c.company.companyName}</span>}
                        </span>
                      </td>
                      <td>{MAIL_TYPE_LABELS[c.type]}</td>
                      <td>{c.location.code}</td>
                      <td>
                        <Age receivedAt={c.receivedAt} />
                      </td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** Manager: the dashboard of the site chosen in the navigation bar. */
export function DashboardScreen() {
  const { selectedSite } = useSite();
  const { user } = useAuth();
  const siteId = selectedSite === 'all' ? user?.sites[0]?.id : selectedSite;
  return siteId ? <DashboardPage siteId={siteId} /> : null;
}
