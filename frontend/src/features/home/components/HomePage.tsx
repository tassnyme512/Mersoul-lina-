'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { latestMails, todaySummary, type Mail, type Today } from '@/services/mailsService';
import { mailsToHandOver, type MailToHandOver } from '@/services/pickupsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icon, type IconName } from '@/shared/icons/Icon';
import { Age, Alert, Avatar, MailTypeIcon, Panel, StatusBadge, TYPE_APPEARANCE } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import styles from './home.module.css';

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** The people expected at the counter: mail waiting, grouped by recipient. */
interface Expected {
  key: string;
  firstName: string;
  lastName: string;
  mails: MailToHandOver[];
}

function groupByRecipient(mails: MailToHandOver[]): Expected[] {
  const groups = new Map<string, Expected>();
  for (const mail of mails) {
    const key = mail.member?.id ?? `company-${mail.company.id}`;
    const group = groups.get(key) ?? {
      key,
      firstName: mail.member?.firstName ?? mail.company.companyName,
      lastName: mail.member?.lastName ?? '',
      mails: [],
    };
    group.mails.push(mail);
    groups.set(key, group);
  }
  // The oldest waiting first: they are the most urgent.
  return [...groups.values()].sort(
    (a, b) => Date.parse(a.mails[0].receivedAt) - Date.parse(b.mails[0].receivedAt),
  );
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** "Accueil" screen of the receptionist: the day at the front desk at a glance. */
export function HomePage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const router = useRouter();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const siteName = user?.sites
    .find((s) => s.id === siteId)
    ?.name.replace(/^Startup Village\s+/i, '');
  const [today] = useState(() => new Date());

  const [summary, setSummary] = useState<Today | null>(null);
  const [waiting, setWaiting] = useState<MailToHandOver[] | null>(null);
  const [latest, setLatest] = useState<Mail[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([todaySummary(siteId), mailsToHandOver({ siteId }), latestMails(siteId)])
      .then(([day, toHandOver, page]) => {
        if (cancelled) return;
        setSummary(day);
        setWaiting(toHandOver);
        setLatest(page.elements);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const expected = waiting ? groupByRecipient(waiting) : [];
  const received = summary?.received;
  const detail = received
    ? (['PARCEL', 'REGISTERED', 'DOCUMENT_CONFIDENTIAL'] as const)
        .filter((type) => received.byType[type] > 0)
        .map((type) => `${received.byType[type]} ${TYPE_APPEARANCE[type].shortLabel.toLowerCase()}`)
        .join(', ')
    : '';

  const actions: {
    href: '/reception' | '/pickups' | '/outgoing' | '/incidents';
    icon: IconName;
    title: string;
    text: string;
    main?: boolean;
  }[] = [
    {
      href: '/reception',
      icon: 'plus',
      title: 'Enregistrer une arrivée',
      text: 'Photo, transporteur, emplacement',
      main: true,
    },
    { href: '/pickups', icon: 'scan', title: 'Scanner un QR code', text: 'Remise au comptoir' },
    {
      href: '/outgoing',
      icon: 'send',
      title: 'Courrier sortant',
      text: summary
        ? summary.outgoingToPrepare
          ? `${plural(summary.outgoingToPrepare, 'envoi')} à préparer`
          : 'Aucun envoi à préparer'
        : '…',
    },
    {
      href: '/incidents',
      icon: 'alert',
      title: 'Déclarer un incident',
      text: summary?.openIncidents
        ? `${plural(summary.openIncidents, 'incident')} en cours`
        : 'Endommagé, perdu, mauvais destinataire',
    },
  ];

  return (
    <>
      <div className={styles.header}>
        <h1>Bonjour {user?.firstName}</h1>
        <p>
          Accueil{siteName ? ` de ${siteName}` : ''} · {LONG_DATE.format(today)}
        </p>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className={styles.layout}>
        <div className={styles.left}>
          <div className={styles.actions}>
            {actions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className={`${styles.action} ${action.main ? styles.mainAction : ''}`}
              >
                <span className={styles.actionIcon}>
                  <Icon name={action.icon} size={22} />
                </span>
                <span className={styles.actionText}>
                  <b>{action.title}</b>
                  <small>{action.text}</small>
                </span>
              </Link>
            ))}
          </div>

          <div className={styles.figures}>
            <Panel className={styles.figure}>
              <small>Arrivées aujourd&apos;hui</small>
              <p>
                <b>{received?.total ?? '…'}</b> courriers
              </p>
              <span>{detail ? `dont ${detail}` : 'Aucun colis ni recommandé'}</span>
            </Panel>
            <Panel className={styles.figure}>
              <small>Remis aujourd&apos;hui</small>
              <p>
                <b>{summary?.pickedUp.total ?? '…'}</b> courriers
              </p>
              <span>
                {summary?.pickedUp.averageHours != null
                  ? `temps moyen ${summary.pickedUp.averageHours} h`
                  : 'Aucune remise pour le moment'}
              </span>
            </Panel>
            <Panel className={styles.figure}>
              <small>En attente</small>
              <p>
                <b>{summary?.pending.total ?? '…'}</b> courriers
              </p>
              <span>{summary ? `dont ${summary.pending.over7Days} de plus de 7 jours` : ''}</span>
            </Panel>
          </div>
        </div>

        <section className={styles.toHandOver} aria-label="À remettre">
          <small>À remettre</small>
          <p className={styles.bigFigure}>
            <b>{waiting ? expected.length : '…'}</b>
            <span>
              {expected.length === 1 ? 'personne attendue' : 'personnes attendues'} ·{' '}
              {plural(waiting?.length ?? 0, 'courrier')}
            </span>
          </p>
          <ul>
            {expected.slice(0, 4).map((person) => {
              const first = person.mails[0];
              return (
                <li key={person.key}>
                  <Avatar firstName={person.firstName} lastName={person.lastName || ' '} />
                  <div>
                    <b>
                      {person.firstName} {person.lastName}
                    </b>
                    <small>
                      {person.mails.length > 1
                        ? `${person.mails.length} courriers · ${first.company.companyName}`
                        : `${TYPE_APPEARANCE[first.type].shortLabel} · ${first.location.code} · ${first.internalNumber.slice(-4)}`}
                    </small>
                  </div>
                  <span className={styles.since}>
                    <Age receivedAt={first.receivedAt} />
                  </span>
                </li>
              );
            })}
            {waiting && expected.length === 0 && (
              <li className={styles.nobody}>Personne n&apos;est attendu : tout a été remis.</li>
            )}
          </ul>
          <Link href="/pickups" className={styles.scanButton}>
            <Icon name="scan" size={16} />
            Scanner un QR code
          </Link>
        </section>
      </div>

      <Panel className={styles.latest}>
        <div className={styles.latestHead}>
          <h2>Dernières arrivées</h2>
          <Link href="/mails">Tout voir</Link>
        </div>
        <div className={styles.scroll}>
          <table className={table.table}>
            <thead>
              <tr>
                <th>Numéro</th>
                <th>Destinataire</th>
                <th>Type</th>
                <th>Emplacement</th>
                <th>Heure</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {latest?.map((mail) => (
                <tr
                  key={mail.id}
                  className={table.clickable}
                  onClick={() => router.push(`/mails/${mail.id}`)}
                >
                  <td>
                    <Link href={`/mails/${mail.id}`} className={styles.number}>
                      {mail.internalNumber}
                    </Link>
                  </td>
                  <td>
                    <div className={table.person}>
                      {mail.member ? (
                        <Avatar firstName={mail.member.firstName} lastName={mail.member.lastName} />
                      ) : (
                        <Avatar firstName={mail.company.companyName} lastName=" " />
                      )}
                      <b>
                        {mail.member
                          ? `${mail.member.firstName} ${mail.member.lastName}`
                          : mail.company.companyName}
                      </b>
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
                  <td>{HOUR.format(new Date(mail.receivedAt))}</td>
                  <td>
                    <StatusBadge status={mail.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {latest?.length === 0 && <div className={table.empty}>Aucun courrier pour le moment.</div>}
      </Panel>
    </>
  );
}
