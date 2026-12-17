import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Indicators } from '@/services/dashboardService';
import { Icon, type IconName } from '@/shared/icons/Icon';
import { Avatar } from '@/shared/ui';
import styles from './dashboard.module.css';

/** "Startup Village Tunis" → "Tunis". */
export function shortName(lastName: string) {
  return lastName.replace(/^Startup Village\s+/i, '');
}

/** Avatar of a company: initials of the first two words ("Medianet" → ME). */
export function CompanyAvatar({ name }: { name: string }) {
  const words = name.split(/\s+/);
  return words.length > 1 ? (
    <Avatar firstName={words[0]} lastName={words[1]} />
  ) : (
    <Avatar firstName={name} lastName={name.slice(1)} />
  );
}

const HOUR = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Tunis',
});
const DAY = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Africa/Tunis',
});

/** "Tâche de 06:00 : 8 relances, 3 alertes". */
export function runSentence(task: Indicators['toHandle']['lastReminderRun']) {
  if (!task) return 'Les relances automatiques n’ont pas encore tourné.';
  const date = new Date(task.date);
  const when = `${task.manual ? 'Lancement manuel' : 'Tâche'} du ${DAY.format(date)} à ${HOUR.format(date)}`;
  const parts = [
    `${task.reminders} relance${task.reminders > 1 ? 's' : ''}`,
    `${task.alerts} alerte${task.alerts > 1 ? 's' : ''}`,
  ];
  if (task.returns)
    parts.push(
      `${task.returns} retour${task.returns > 1 ? 's' : ''} proposé${task.returns > 1 ? 's' : ''}`,
    );
  return `${when} : ${parts.join(', ')}`;
}

/** A row of the "To handle" card. */
export function TodoRow({
  icon,
  tone,
  text,
  subText,
  action,
  link,
  principal = false,
}: {
  icon: IconName;
  tone: 'danger' | 'attention' | 'indigo';
  text: ReactNode;
  subText?: string;
  action: string;
  link: string;
  principal?: boolean;
}) {
  return (
    <li className={styles.todoRow}>
      <span className={styles.tile} data-tone={tone}>
        <Icon name={icon} size={18} />
      </span>
      <span className={styles.rowText}>
        <span>{text}</span>
        {subText && <small>{subText}</small>}
      </span>
      <Link href={link} className={principal ? styles.primaryAction : styles.action}>
        {action}
      </Link>
    </li>
  );
}

/** DASH-04: the companies receiving the most, with a bar proportional to the first one. */
export function Ranking({
  companies,
  withAvatar = false,
}: {
  companies: Indicators['companies'];
  withAvatar?: boolean;
}) {
  if (!companies.length)
    return <p className={styles.empty}>Aucun courrier reçu sur les 30 derniers jours.</p>;
  const max = companies[0].volume;
  return (
    <ol className={styles.ranking}>
      {companies.map((s) => (
        <li key={s.id} title={`${s.companyName} : ${s.volume} courrier${s.volume > 1 ? 's' : ''}`}>
          {withAvatar && <CompanyAvatar name={s.companyName} />}
          <span className={styles.rankingBody}>
            <span className={styles.rankingHead}>
              <b>{s.companyName}</b>
              <span>
                {s.volume} courrier{s.volume > 1 ? 's' : ''}
              </span>
            </span>
            <span className={styles.rankingTrack}>
              <span style={{ width: `${(s.volume / max) * 100}%` }} />
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

const count = (value: number | null, suffix = '') =>
  value === null ? '' : `${String(value).replace('.', ',')}${suffix}`;

/** Content of the "Export" CSV: indicators, site comparison, volume per day, companies. */
export function exportIndicators(i: Indicators): string[][] {
  const codes = i.sites.map((s) => s.code);
  return [
    ['Indicateur', 'Valeur'],
    ['Généré le', new Date(i.generatedAt).toLocaleString('fr-FR')],
    ['Sites', i.sites.map((s) => shortName(s.name)).join(', ')],
    ['Courriers en attente', String(i.pending.total)],
    ['Dont plus de 7 jours', String(i.pending.over7Days)],
    ['Reçu', String(i.pending.byStatus.RECEIVED)],
    ['Notifié', String(i.pending.byStatus.NOTIFIED)],
    ['Relancé', String(i.pending.byStatus.REMINDED)],
    ['À retourner', String(i.pending.byStatus.TO_RETURN)],
    ['Reçus sur 30 jours', String(i.volume.total30Days)],
    ['Reçus sur 7 jours', String(i.volume.total7Days)],
    ['Temps moyen de retrait (h)', count(i.pickup.averageHours)],
    ['Temps moyen de retrait, mois précédent (h)', count(i.pickup.previousMonthAverageHours)],
    ['Retirés sous 48 h (%)', count(i.pickup.within48hShare)],
    ['Taux d’incident (%)', count(i.incidents.rate)],
    [],
    [
      'Site',
      'Agents',
      'En attente',
      'Plus de 7 jours',
      'Reçus 30 jours',
      'Retrait moyen (h)',
      'Taux d’incident (%)',
      'État',
    ],
    ...i.perSite.map((s) => [
      shortName(s.name),
      String(s.agents),
      String(s.pending),
      String(s.over7Days),
      String(s.volume30Days),
      count(s.averagePickupHours),
      count(s.incidentRate),
      s.state === 'NORMAL' ? 'Normal' : 'Délais à surveiller',
    ]),
    [],
    ['Jour', ...(codes.length > 1 ? i.sites.map((s) => shortName(s.name)) : []), 'Total reçus'],
    ...i.volume.perDay.map((j) => [
      j.day,
      ...(codes.length > 1 ? codes.map((c) => String(j.perSite[c] ?? 0)) : []),
      String(j.total),
    ]),
    [],
    ['Société', 'Courriers reçus (30 jours)'],
    ...i.companies.map((s) => [s.companyName, String(s.volume)]),
  ];
}
