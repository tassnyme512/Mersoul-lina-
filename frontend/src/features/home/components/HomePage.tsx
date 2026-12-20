'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { latestMails, todaySummary, type Mail, type Today } from '@/services/mailsService';
import { mailsToHandOver, type MailToHandOver } from '@/services/pickupsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import {
  Alert,
  daysSince,
  DamagedParcelIllustration,
  EnvelopeIllustration,
  LogoBlocks,
  ParcelIllustration,
  QrIllustration,
  StatusBadge,
  TYPE_APPEARANCE,
} from '@/shared/ui';
import { AgeRing } from './AgeRing';
import { WaitingDonut, type WaitingSlice } from './WaitingDonut';
import styles from './home.module.css';

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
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

/** Waiting mail split by age, with the colors of the reminder levels (DESIGN.md §2). */
function waitingSlices(mails: MailToHandOver[]): WaitingSlice[] {
  const slices: WaitingSlice[] = [
    { label: '15 jours et plus', color: 'var(--ml-age-15)', count: 0 },
    { label: '10 à 14 jours', color: 'var(--ml-age-10)', count: 0 },
    { label: '3 à 9 jours', color: 'var(--ml-age-3)', count: 0 },
    { label: '0 à 2 jours', color: 'var(--ml-age-0)', count: 0 },
  ];
  for (const mail of mails) {
    const days = daysSince(mail.receivedAt);
    slices[days >= 15 ? 0 : days >= 10 ? 1 : days >= 3 ? 2 : 3].count++;
  }
  return slices;
}

/** Legend of the rings of "À remettre". */
const AGE_LEGEND = [
  { label: '0 à 2 jours', color: 'var(--ml-age-0)' },
  { label: 'J+3', color: 'var(--ml-age-3)' },
  { label: 'J+10', color: 'var(--ml-age-10)' },
  { label: 'J+15 : retour', color: 'var(--ml-age-15)' },
];

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** "Accueil" screen of the receptionist: a mosaic of the day at the front desk. */
export function HomePage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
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
    Promise.all([todaySummary(siteId), mailsToHandOver({ siteId }), latestMails(siteId, 4)])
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
  const figure = (value: number | undefined) => value ?? '…';

  return (
    <>
      {error && <Alert>{error}</Alert>}

      <div className={styles.mosaic}>
        {/* Photo of the space, greeting and the day's figures */}
        <section className={styles.hero}>
          <Image
            src="/brand/cothinking.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 1100px) 100vw, 50vw"
            className={styles.heroPhoto}
          />
          <div className={styles.heroContent}>
            <LogoBlocks size={16} />
            <div>
              <h1>Bonjour {user?.firstName}</h1>
              <p className={styles.date}>
                Accueil{siteName ? ` de ${siteName}` : ''} · {LONG_DATE.format(today)}
              </p>
            </div>
            <div className={styles.heroFigures}>
              <span>
                <b>{figure(summary?.received.total)}</b> arrivées
              </span>
              <span>
                <b>{figure(summary?.pickedUp.total)}</b> remis
              </span>
              <span>
                <b>{figure(summary?.pending.total)}</b> en attente
              </span>
              <Link href="/incidents" className={styles.incidentChip}>
                <DamagedParcelIllustration size={48} />
                <span>
                  <b>{plural(summary?.openIncidents ?? 0, 'incident')}</b>
                  <small>Déclarer ou voir</small>
                </span>
              </Link>
            </div>
          </div>
        </section>

        <Link href="/reception" className={`${styles.tile} ${styles.blue}`}>
          <span className={styles.tileTitle}>
            <i />
            Nouvelle arrivée
          </span>
          <span className={styles.tileArt}>
            <ParcelIllustration size={130} />
          </span>
          <span className={styles.tileFigure}>
            <b>+</b>
            <small>5 étapes, pas à pas</small>
          </span>
        </Link>

        <Link href="/pickups" className={`${styles.tile} ${styles.yellow}`}>
          <span className={styles.tileTitle}>
            <i />
            Scanner un QR code
          </span>
          <span className={styles.tileArt}>
            <QrIllustration size={120} />
          </span>
          <span className={styles.tileFigure}>
            <b>{waiting ? expected.length : '…'}</b>
            <small>{expected.length === 1 ? 'personne attendue' : 'personnes attendues'}</small>
          </span>
        </Link>

        {/* Waiting time of the mail still at the front desk */}
        <section className={styles.card}>
          <h2>Temps d&apos;attente</h2>
          <WaitingDonut slices={waitingSlices(waiting ?? [])} total={waiting?.length} />
        </section>

        {/* People to serve, the ring fills up until the return delay (J+15) */}
        <section className={styles.toHandOver} aria-label="À remettre">
          <div className={styles.toHandOverHead}>
            <h2>À remettre</h2>
            <span>
              {waiting
                ? `${plural(expected.length, 'personne')} · ${plural(waiting.length, 'courrier')}`
                : '…'}
            </span>
          </div>
          <div className={styles.people}>
            {expected.slice(0, 8).map((person) => (
              <Link key={person.key} href="/pickups" className={styles.person}>
                <AgeRing
                  firstName={person.firstName}
                  lastName={person.lastName}
                  days={daysSince(person.mails[0].receivedAt)}
                />
                <small>
                  {person.firstName} {person.lastName.charAt(0)}
                  {person.lastName ? '.' : ''}
                </small>
              </Link>
            ))}
            {waiting && expected.length === 0 && (
              <p className={styles.nobody}>Personne n&apos;est attendu : tout a été remis.</p>
            )}
          </div>
          <ul className={styles.ageLegend} aria-label="Couleur du cercle selon l'attente">
            {AGE_LEGEND.map((item) => (
              <li key={item.label}>
                <i style={{ borderColor: item.color }} />
                {item.label}
              </li>
            ))}
          </ul>
        </section>

        <Link href="/outgoing" className={`${styles.tile} ${styles.green}`}>
          <span className={styles.tileTitle}>
            <i />
            Courrier sortant
          </span>
          <span className={styles.tileArt}>
            <EnvelopeIllustration size={118} leaving />
          </span>
          <span className={styles.tileFigure}>
            <b>{figure(summary?.outgoingToPrepare)}</b>
            <small>
              {summary?.outgoingToPrepare === 1 ? 'envoi à préparer' : 'envois à préparer'}
            </small>
          </span>
        </Link>

        {/* Last arrivals, as illustrated cards */}
        <section className={styles.latest}>
          <div className={styles.latestHead}>
            <h2>Dernières arrivées</h2>
            <Link href="/mails">Tout voir</Link>
          </div>
          <div className={styles.latestCards}>
            {latest?.map((mail) => (
              <Link key={mail.id} href={`/mails/${mail.id}`} className={styles.mailCard}>
                {mail.type === 'PARCEL' || mail.type === 'GIFT' ? (
                  <ParcelIllustration size={64} />
                ) : (
                  <EnvelopeIllustration
                    size={64}
                    stamp={mail.type === 'LETTER' ? '#16AEE5' : '#EE265D'}
                  />
                )}
                <span className={styles.mailText}>
                  <b>
                    {mail.member
                      ? `${mail.member.firstName} ${mail.member.lastName}`
                      : mail.company.companyName}
                  </b>
                  <small>
                    {TYPE_APPEARANCE[mail.type].shortLabel} · {mail.location.code} ·{' '}
                    {HOUR.format(new Date(mail.receivedAt))}
                  </small>
                  <StatusBadge status={mail.status} />
                </span>
              </Link>
            ))}
            {latest?.length === 0 && (
              <p className={styles.nobody}>Aucun courrier pour le moment.</p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
