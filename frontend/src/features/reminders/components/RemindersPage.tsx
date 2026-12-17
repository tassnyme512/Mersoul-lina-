'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  loadSummary,
  runReminders,
  remindMail,
  activeReminders,
  postponeReturn,
  returnsToValidate,
  confirmReturn,
  type ActiveReminder,
  type ReturnToValidate,
  type RemindersSummary,
} from '@/services/remindersService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { MAIL_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon, type IconName } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, PageHeader, Panel, StatusBadge } from '@/shared/ui';
import { downloadCsv } from '@/shared/utils/csv';
import styles from './reminders.module.css';

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** "5 déc." from a YYYY-MM-DD date or an instant. */
function shortDay(date: string) {
  const instant = date.length === 10 ? new Date(`${date}T12:00:00Z`) : new Date(date);
  return SHORT_DAY.format(instant);
}

const ACTION_LABEL: Record<string, string> = {
  REMINDER_1: 'Relance 1',
  REMINDER_2: 'Relance 2',
  MANAGER_ALERT: 'Alerte manager',
};

function nameOf(mail: {
  member: { firstName: string; lastName: string } | null;
  company: { companyName: string };
}) {
  return mail.member
    ? `${mail.member.firstName} ${mail.member.lastName}`
    : mail.company.companyName;
}

/**
 * Reminders and uncollected mail (REL-01 to REL-05): the system sends reminders on its own every morning;
 * the manager follows the steps and only decides on returns to the sender.
 */
export function RemindersPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const siteName = user?.sites
    .find((s) => s.id === siteId)
    ?.name.replace(/^Startup Village\s+/i, '');

  const [summary, setSummary] = useState<RemindersSummary | null>(null);
  // Computed on load: does the next run fall tomorrow?
  const [tomorrowRun, setTomorrowRun] = useState(false);
  const [inProgress, setInProgress] = useState<ActiveReminder[] | null>(null);
  const [returns, setReturns] = useState<ReturnToValidate[] | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadSummary(siteId), activeReminders(siteId), returnsToValidate(siteId)])
      .then(([s, e, r]) => {
        if (cancelled) return;
        setSummary(s);
        setTomorrowRun(new Date(s.nextRun).getTime() - Date.now() > 12 * 60 * 60 * 1000);
        setInProgress(e);
        setReturns(r);
      })
      .catch((e: Error) => !cancelled && setMessage({ tone: 'error', text: e.message }));
    return () => {
      cancelled = true;
    };
  }, [siteId, version]);

  /** Runs an action, shows its result, then reloads the screen. */
  async function act(key: string, work: () => Promise<string>) {
    setAction(key);
    setMessage(null);
    try {
      setMessage({ tone: 'success', text: await work() });
      refresh();
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Action impossible.' });
    } finally {
      setAction(null);
    }
  }

  const launch = () =>
    act('run', async () => {
      const reports = await runReminders(siteId);
      const total = reports.reduce(
        (t, b) => ({
          reminders: t.reminders + b.reminders1 + b.reminders2,
          alerts: t.alerts + b.alerts,
          returns: t.returns + b.returns,
        }),
        { reminders: 0, alerts: 0, returns: 0 },
      );
      return `Relances lancées : ${total.reminders} relance(s), ${total.alerts} alerte(s), ${total.returns} retour(s) proposé(s).`;
    });

  function exportCsv() {
    const rows = [
      [
        'Numéro',
        'Destinataire',
        'Société',
        'Reçu le',
        'Jours',
        'Étape',
        'Dernière action',
        'Prochaine étape',
      ],
      ...(inProgress ?? []).map((c) => [
        c.internalNumber,
        nameOf(c),
        c.company.companyName,
        c.receivedAt.slice(0, 10),
        String(c.days),
        c.step ?? '',
        c.lastAction ? `${ACTION_LABEL[c.lastAction.type]} ${c.lastAction.date.slice(0, 10)}` : '',
        `${c.nextStep.label} ${c.nextStep.date}`,
      ]),
      ...(returns ?? []).map((c) => [
        c.internalNumber,
        nameOf(c),
        c.company.companyName,
        c.receivedAt.slice(0, 10),
        String(c.days),
        'TO_RETURN',
        `${c.reminders} relance(s)${c.alert ? ', alerte' : ''}`,
        'Retour à valider',
      ]),
    ];
    downloadCsv(
      `relances-${siteName ?? 'tous-les-sites'}-${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
    );
  }

  const delays = summary?.delays;
  const cards: {
    key: string;
    delay: string;
    title: string;
    subtitle: string;
    count: number;
    color: string;
    icon: IconName;
  }[] = [
    {
      key: 'r1',
      delay: `J+${delays?.reminder1Delay ?? 3}`,
      title: '1re relance',
      subtitle: 'Email au destinataire',
      count: summary?.steps.reminder1 ?? 0,
      color: 'var(--ml-age-3)',
      icon: 'email',
    },
    {
      key: 'r2',
      delay: `J+${delays?.reminder2Delay ?? 7}`,
      title: '2e relance',
      subtitle: 'Email au destinataire',
      count: summary?.steps.reminder2 ?? 0,
      color: 'var(--ml-age-7)',
      icon: 'email',
    },
    {
      key: 'al',
      delay: `J+${delays?.managerAlertDelay ?? 10}`,
      title: 'Alerte',
      subtitle: 'Notification au manager',
      count: summary?.steps.alert ?? 0,
      color: 'var(--ml-age-10)',
      icon: 'alert',
    },
    {
      key: 're',
      delay: `J+${delays?.returnDelay ?? 15}`,
      title: "Retour à l'expéditeur",
      subtitle: 'À valider par le manager',
      count: summary?.steps.toReturn ?? 0,
      color: 'var(--ml-age-15)',
      icon: 'returnArrow',
    },
  ];

  const last = summary?.lastRun;
  const next = summary && new Date(summary.nextRun);

  return (
    <>
      <div className={styles.header}>
        <PageHeader
          title="Relances et non-retrait"
          subtitle="Le système relance seul. Vous ne validez que les retours."
        />
        <div className={styles.headerButtons}>
          <Button onClick={launch} disabled={action !== null}>
            <Icon name="history" size={16} />
            {action === 'run' ? 'En cours…' : 'Lancer maintenant'}
          </Button>
          <Button onClick={exportCsv} disabled={!inProgress}>
            <Icon name="download" size={16} />
            Exporter en CSV
          </Button>
        </div>
      </div>

      {message && (
        <div style={{ marginBottom: 14 }}>
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      <div className={styles.steps}>
        {cards.map((card, index) => (
          <Fragment key={card.key}>
            {index > 0 && (
              <span className={styles.arrow} aria-hidden="true">
                <Icon name="chevronRight" />
              </span>
            )}
            <Panel className={styles.card}>
              <div className={styles.cardHead}>
                <span className={styles.tileIcon} style={{ background: card.color }}>
                  <Icon name={card.icon} size={20} />
                </span>
                <b>{card.delay}</b>
              </div>
              <strong>{card.title}</strong>
              <small>{card.subtitle}</small>
              <div className={styles.account}>
                <span>{summary ? card.count : '…'}</span>
                <span>courrier{card.count > 1 ? 's' : ''}</span>
              </div>
            </Panel>
          </Fragment>
        ))}
      </div>

      <div className={styles.runResult}>
        <Icon name="history" size={18} />
        <span>
          Tâche planifiée chaque jour à {String(summary?.runHour ?? 6).padStart(2, '0')}:00
          {last
            ? ` · dernière exécution ${shortDay(last.date)} à ${HOUR.format(new Date(last.date))}${last.manual ? ' (manuelle)' : ''} : ${last.reminders} relance(s), ${last.alerts} alerte(s), ${last.returns} retour(s)`
            : ' · pas encore exécutée'}
          {next && ` · prochaine ${tomorrowRun ? 'demain' : "aujourd'hui"} ${HOUR.format(next)}`}
          {delays
            ? ` · délais du site : ${delays.reminder1Delay}, ${delays.reminder2Delay}, ${delays.managerAlertDelay} et ${delays.returnDelay} jours`
            : ' · délais propres à chaque site'}
        </span>
      </div>

      <div className={styles.grid}>
        <Panel className={styles.block}>
          <h2>Relances en cours</h2>
          <div className={styles.table}>
            <table>
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>Destinataire</th>
                  <th>Dernière action</th>
                  <th>Prochaine étape</th>
                  <th aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {inProgress?.map((mail) => (
                  <tr key={mail.id}>
                    <td>
                      <Link href={`/mails/${mail.id}`} className={styles.number}>
                        {mail.internalNumber}
                      </Link>
                    </td>
                    <td>
                      <div className={styles.person}>
                        {mail.member ? (
                          <Avatar
                            firstName={mail.member.firstName}
                            lastName={mail.member.lastName}
                          />
                        ) : (
                          <Avatar firstName={mail.company.companyName} lastName="" />
                        )}
                        <div>
                          <b>{nameOf(mail)}</b>
                          <small>{mail.company.companyName}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {mail.lastAction
                        ? `${ACTION_LABEL[mail.lastAction.type]} · ${shortDay(mail.lastAction.date)}`
                        : '—'}
                    </td>
                    <td>
                      {mail.nextStep.label} · {shortDay(mail.nextStep.date)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Button
                        size="small"
                        disabled={action !== null}
                        onClick={() =>
                          act(`relancer-${mail.id}`, async () => {
                            const notification = await remindMail(mail.id);
                            return notification.sendStatus === 'FAILED'
                              ? `La relance de ${mail.internalNumber} n'a pas pu partir (voir Notifications).`
                              : `Relance envoyée à ${notification.recipientEmail}.`;
                          })
                        }
                      >
                        <Icon name="bell" size={15} />
                        {action === `relancer-${mail.id}` ? 'Envoi…' : 'Relancer'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {inProgress && inProgress.length === 0 && (
              <div className={styles.empty}>
                Aucune relance en cours : tout est retiré dans les délais.
              </div>
            )}
          </div>
        </Panel>

        <Panel className={styles.block}>
          <h2>
            Retours à valider <span className={styles.roleLabel}>Manager</span>
          </h2>
          <div className={styles.returns}>
            {returns?.length === 0 && (
              <div className={styles.empty}>Aucun courrier à retourner à l&apos;expéditeur.</div>
            )}
            {returns?.map((mail) => (
              <div key={mail.id} className={styles.returnArrow}>
                <div className={styles.returnHead}>
                  {mail.member ? (
                    <Avatar firstName={mail.member.firstName} lastName={mail.member.lastName} />
                  ) : (
                    <Avatar firstName={mail.company.companyName} lastName="" />
                  )}
                  <div>
                    <b>{nameOf(mail)}</b>
                    <small>
                      {mail.company.companyName} · {MAIL_TYPE_LABELS[mail.type]} ·{' '}
                      <Link href={`/mails/${mail.id}`}>{mail.internalNumber}</Link> ·{' '}
                      {mail.location.code}
                    </small>
                  </div>
                  <StatusBadge status={mail.status} />
                </div>
                <div className={styles.returnSummary}>
                  En attente depuis {mail.days} jours ·{' '}
                  {mail.reminders === 0
                    ? 'aucune relance envoyée'
                    : `${mail.reminders} relance${mail.reminders > 1 ? 's' : ''}${mail.alert ? ' et 1 alerte' : ''} sans retrait`}
                </div>
                <div className={styles.returnActions}>
                  <Button
                    variant="primary"
                    size="small"
                    disabled={action !== null}
                    onClick={() =>
                      act(`retour-${mail.id}`, async () => {
                        await confirmReturn(mail.id);
                        return `${mail.internalNumber} : retour à l'expéditeur validé.`;
                      })
                    }
                  >
                    <Icon name="returnArrow" size={15} />
                    Valider le retour
                  </Button>
                  <Button
                    size="small"
                    disabled={action !== null}
                    onClick={() =>
                      act(`report-${mail.id}`, async () => {
                        const result = await postponeReturn(mail.id, 5);
                        return `${mail.internalNumber} gardé 5 jours de plus : retour reproposé le ${shortDay(result.returnPostponedUntil)}`;
                      })
                    }
                  >
                    Garder 5 jours de plus
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
