'use client';

import { useEffect, useState } from 'react';
import { loadIndicators, type Indicators } from '@/services/dashboardService';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, PageHeader, Panel } from '@/shared/ui';
import { downloadCsv } from '@/shared/utils/csv';
import { Histogram, Breakdown, type Series } from './Charts';
import { Ranking, TodoRow, exportIndicators, shortName } from './common';
import { DashboardPage } from './DashboardPage';
import styles from './dashboard.module.css';

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
/** Fixed color per site (never by rank), from the brand colors: Tunis blue, La Charguia yellow. */
const SITE_COLORS = ['var(--ml-primary)', 'var(--sv-yellow)', 'var(--sv-green)', 'var(--sv-pink)'];

const decimal = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Super admin: "All sites" shows the global view, a specific site shows its dashboard. */
export function GlobalViewScreen() {
  const { selectedSite } = useSite();
  return selectedSite === 'all' ? <GlobalViewPage /> : <DashboardPage siteId={selectedSite} />;
}

/** Global view (US-09, DASH-05): the sites side by side. */
function GlobalViewPage() {
  const { selectSite } = useSite();
  const [i, setIndicators] = useState<Indicators | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => LONG_DATE.format(new Date()));

  useEffect(() => {
    let cancelled = false;
    loadIndicators()
      .then((d) => !cancelled && setIndicators(d))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const sites = i?.perSite ?? [];
  const color = (code: string) => {
    const index = (i?.sites ?? []).findIndex((s) => s.code === code);
    return SITE_COLORS[index % SITE_COLORS.length];
  };
  const series: Series[] = sites.map((s) => ({
    key: s.code,
    label: shortName(s.name),
    color: color(s.code),
  }));
  const days = i?.volume.perDay.slice(-14) ?? [];
  const inactive = i?.toHandle.inactiveAccounts ?? [];
  const sitesWithDefaults = sites.filter((s) => s.defaultDelays);
  const inactiveNames = inactive.slice(0, 2).map((u) => `${u.firstName} ${u.lastName}`);
  const others = inactive.length - inactiveNames.length;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Vue globale"
        subtitle={`Tous les sites · ${today}`}
        actions={
          <Button
            variant="secondary"
            disabled={!i}
            onClick={() =>
              i && downloadCsv(`vue-globale-${i.generatedAt.slice(0, 10)}.csv`, exportIndicators(i))
            }
          >
            <Icon name="download" /> Exporter en CSV
          </Button>
        }
      />

      {error && <Alert>{error}</Alert>}

      <div className={styles.figuresRow}>
        <Panel className={`${styles.hero} ${styles.heroCompact}`}>
          <h2 className={styles.heroTitle}>Courriers en attente · tous les sites</h2>
          <p className={styles.heroRow}>
            <span className={styles.heroFigure}>{i?.pending.total ?? '—'}</span>
            <span>dont {i?.pending.over7Days ?? 0} de plus de 7 jours</span>
          </p>
          <Breakdown
            parts={sites.map((s, index) => ({
              key: s.code,
              label: shortName(s.name),
              value: s.pending,
              color: index % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)',
            }))}
          />
          <div className={styles.heroFooter}>
            {sites.map((s) => (
              <span key={s.code}>
                {shortName(s.name)} <b>{s.pending}</b>
              </span>
            ))}
          </div>
        </Panel>

        <Panel className={styles.card}>
          <h2 className={styles.cardTitle}>Volume reçu</h2>
          <p className={styles.figure}>
            {i?.volume.total30Days ?? '—'}
            <span>courriers</span>
          </p>
          <p className={styles.detail}>
            30 jours · {sites.map((s) => `${shortName(s.name)} ${s.volume30Days}`).join(', ')}
          </p>
        </Panel>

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
            {sites
              .map(
                (s) =>
                  `${shortName(s.name)} ${s.averagePickupHours != null ? `${Math.round(s.averagePickupHours)} h` : '—'}`,
              )
              .join(' · ')}
          </p>
        </Panel>

        <Panel className={styles.card}>
          <h2 className={styles.cardTitle}>Taux d’incident</h2>
          <p className={styles.figure}>
            {i?.incidents.rate != null ? decimal(i.incidents.rate) : '—'}
            <span>%</span>
          </p>
          <p className={styles.detail}>
            {i?.incidents.count30Days ?? 0} incident
            {(i?.incidents.count30Days ?? 0) > 1 ? 's' : ''} pour {i?.volume.total30Days ?? 0}{' '}
            courriers (30 jours)
          </p>
        </Panel>
      </div>

      <div className={styles.globalMiddleRow}>
        <Panel className={styles.card}>
          <h2 className={styles.sectionTitle}>Comparaison des sites</h2>
          <div className={styles.scrollTable}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Agents</th>
                  <th>En attente</th>
                  <th>&gt; 7 jours</th>
                  <th>Retrait moyen</th>
                  <th>Incidents</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {sites.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span className={styles.site}>
                        <span className={styles.siteCode}>{s.code.slice(0, 2)}</span>
                        <b>{shortName(s.name)}</b>
                      </span>
                    </td>
                    <td>{s.agents}</td>
                    <td>
                      <b>{s.pending}</b>
                    </td>
                    <td>{s.over7Days}</td>
                    <td>
                      {s.averagePickupHours != null ? `${Math.round(s.averagePickupHours)} h` : '—'}
                    </td>
                    <td>{s.incidentRate != null ? `${decimal(s.incidentRate)} %` : '—'}</td>
                    <td>
                      <span className={styles.state} data-state={s.state}>
                        {s.state === 'NORMAL' ? 'Normal' : 'Délais à surveiller'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.note}>
            « Délais à surveiller » : au moins un quart des courriers en attente ont plus de 7
            jours.
          </p>
          <div className={styles.siteLinks}>
            {sites.map((s) => (
              <Button key={s.id} variant="secondary" onClick={() => selectSite(s.id)}>
                <Icon name="chevronRight" /> Voir {shortName(s.name)}
              </Button>
            ))}
          </div>
        </Panel>

        <Panel className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.sectionTitle}>Sociétés par volume</h2>
            <span className={styles.note}>tous les sites · 30 jours</span>
          </div>
          <Ranking companies={i?.companies ?? []} />
        </Panel>
      </div>

      <div className={styles.globalMiddleRow}>
        <Panel className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.sectionTitle}>Volume reçu par jour</h2>
            <ul className={styles.inlineLegend}>
              {series.map((s) => (
                <li key={s.key}>
                  <i style={{ background: s.color }} /> {s.label}
                </li>
              ))}
            </ul>
          </div>
          {i && (
            <Histogram
              days={days.map((j) => j.day)}
              series={series}
              value={(index, code) => days[index].perSite[code] ?? 0}
            />
          )}
        </Panel>

        <Panel className={styles.card}>
          <h2 className={styles.sectionTitle}>À traiter</h2>
          <ul className={styles.toHandle}>
            <TodoRow
              icon="person"
              tone="blue"
              text={
                <b>
                  {inactive.length} compte{inactive.length > 1 ? 's' : ''} inactif
                  {inactive.length > 1 ? 's' : ''} depuis 30 jours
                </b>
              }
              subText={
                inactive.length
                  ? `${inactiveNames.join(', ')}${others > 0 ? ` · ${others} autre${others > 1 ? 's' : ''}` : ''}`
                  : 'Tout le monde s’est connecté récemment'
              }
              action="Voir"
              link="/administration"
            />
            {sitesWithDefaults.map((s) => (
              <TodoRow
                key={s.id}
                icon="tools"
                tone="blue"
                text={<b>Délais de {shortName(s.name)} par défaut</b>}
                subText="Aucun réglage propre au site"
                action="Régler"
                link="/administration"
              />
            ))}
            <TodoRow
              icon="returnArrow"
              tone="danger"
              text={
                <b>
                  {i?.toHandle.returnsToValidate ?? 0} retour
                  {(i?.toHandle.returnsToValidate ?? 0) > 1 ? 's' : ''} à valider
                </b>
              }
              subText={`${i?.toHandle.alerts ?? 0} alerte(s) J+10 · ${i?.toHandle.failedEmails ?? 0} email(s) non envoyé(s)`}
              action="Voir"
              link="/reminders"
            />
          </ul>
        </Panel>
      </div>
    </div>
  );
}
