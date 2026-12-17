'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  mailByCode,
  mailByNumber,
  mailsToHandOver,
  NUMBER_FORMAT,
  type MailToHandOver,
} from '@/services/pickupsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icon } from '@/shared/icons/Icon';
import { Avatar, Button, Field, PageHeader, MailTypeIcon, Panel } from '@/shared/ui';
import { PickupSteps } from './PickupSteps';
import { QrScanner } from './QrScanner';
import styles from './pickups.module.css';

interface Found {
  mail: MailToHandOver;
  byQr: boolean;
}

/** Displayed recipient name: the member, or the company for a mail addressed to the whole company. */
export function recipientName(mail: MailToHandOver) {
  return mail.member
    ? `${mail.member.firstName} ${mail.member.lastName}`
    : mail.company.companyName;
}

/** URL of the handover screen for this mail. */
function handoverAddress(mail: MailToHandOver, byQr: boolean) {
  const settings = new URLSearchParams({ mails: mail.id });
  if (byQr) settings.set('qr', mail.id);
  return `/pickups/handover?${settings.toString()}`;
}

/**
 * "Scan the QR code" screen (RET-01, US-05): camera, or typing the internal number.
 * The input also accepts the text of a 2D scanner gun that reads the QR code on the phone.
 */
export function ScanPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const router = useRouter();
  const site = user?.sites.find((s) => s.id === selectedSite);

  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(false);
  const [input, setInput] = useState('');
  const [expectedMails, setExpectedMails] = useState<MailToHandOver[] | null>(null);
  const lastCode = useRef<string | null>(null);

  useEffect(() => {
    if (!site) return;
    mailsToHandOver({ siteId: site.id })
      .then(setExpectedMails)
      .catch(() => setExpectedMails([]));
  }, [site]);

  const lookUp = useCallback(async (text: string, byQr: boolean) => {
    setSearch(true);
    setError(null);
    try {
      const mail = byQr ? await mailByCode(text) : await mailByNumber(text);
      setFound({ mail, byQr });
    } catch (e) {
      setFound(null);
      setError(e instanceof Error ? e.message : 'Recherche impossible.');
    } finally {
      setSearch(false);
    }
  }, []);

  // The same QR code stays in front of the camera for several frames in a row: it is only looked up once.
  const onCode = useCallback(
    (text: string) => {
      if (text === lastCode.current) return;
      lastCode.current = text;
      void lookUp(text, !NUMBER_FORMAT.test(text));
    },
    [lookUp],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    lastCode.current = null;
    // A TUN-YYYYMMDD-NNNN number, or the text of a QR code typed by a scanner gun.
    void lookUp(text, !NUMBER_FORMAT.test(text));
  }

  function restart() {
    setFound(null);
    setError(null);
    lastCode.current = null;
  }

  if (!site) {
    return (
      <>
        <PageHeader title="Scanner le QR code" />
        <Panel>Choisissez d&apos;abord un site dans la barre de navigation.</Panel>
      </>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <PageHeader
          title="Scanner le QR code"
          subtitle={`Tablette de l'accueil · site ${site.name.replace(/^Startup Village\s+/i, '')}`}
        />
        <PickupSteps done={found ? 1 : 0} />
      </div>

      <div className={styles.scanGrid}>
        <section className={styles.cameraFrame} aria-label="Scanner">
          <QrScanner onCode={onCode} active={!found && !search} />

          <div className={styles.scanResult} aria-live="polite">
            {found ? (
              <>
                <span className={styles.okBadge}>
                  <Icon name="check" size={20} thickness={2.4} />
                </span>
                <div>
                  <small>
                    {found.mail.internalNumber} · {found.mail.location.code}
                    {found.mail.confidential ? ' · confidentiel' : ''}
                  </small>
                  <b>
                    {recipientName(found.mail)}
                    {found.mail.member ? ` · ${found.mail.company.companyName}` : ''}
                  </b>
                </div>
                <div className={styles.action} style={{ display: 'flex', gap: 8 }}>
                  <Button onClick={restart}>Annuler</Button>
                  <Button
                    variant="primary"
                    autoFocus
                    onClick={() => router.push(handoverAddress(found.mail, found.byQr))}
                  >
                    Continuer
                    <Icon name="arrowRight" size={16} />
                  </Button>
                </div>
              </>
            ) : error ? (
              <>
                <span className={styles.koBadge}>
                  <Icon name="cross" size={18} thickness={2.4} />
                </span>
                <div role="alert">
                  <b style={{ fontSize: 15 }}>{error}</b>
                </div>
                <div className={styles.action}>
                  <Button onClick={restart}>Scanner un autre code</Button>
                </div>
              </>
            ) : (
              <span className={styles.waiting}>
                {search ? 'Recherche du courrier…' : 'En attente d’un QR code…'}
              </span>
            )}
          </div>
        </section>

        <div className={styles.column}>
          <Panel as="form" className={styles.sideCard} onSubmit={submit}>
            <span className={styles.legend}>Pas de QR ? Saisir le numéro</span>
            <div className={styles.numberInput}>
              <Field
                label="Numéro du courrier"
                aria-label="Numéro du courrier ou code du QR"
                placeholder={`${site.code}-AAAAMMJJ-0001`}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                autoComplete="off"
                style={{ textTransform: 'uppercase' }}
              />
              <button
                type="submit"
                className={styles.squareButton}
                aria-label="Rechercher"
                disabled={!input.trim() || search}
                style={{ alignSelf: 'flex-end', height: 52 }}
              >
                <Icon name="arrowRight" />
              </button>
            </div>
          </Panel>

          <Panel className={styles.sideCard}>
            <span className={styles.legend}>En attente de retrait</span>
            {expectedMails === null ? null : expectedMails.length === 0 ? (
              <span className={styles.empty}>Aucun courrier en attente sur ce site.</span>
            ) : (
              expectedMails.slice(0, 6).map((mail) => (
                <button
                  key={mail.id}
                  type="button"
                  className={styles.expected}
                  onClick={() => {
                    setError(null);
                    setFound({ mail, byQr: false });
                  }}
                >
                  {mail.member ? (
                    <Avatar firstName={mail.member.firstName} lastName={mail.member.lastName} />
                  ) : (
                    <MailTypeIcon type={mail.type} />
                  )}
                  <span>
                    {recipientName(mail)}
                    <small>
                      {mail.internalNumber} · {mail.company.companyName}
                    </small>
                  </span>
                  <span className={styles.location}>
                    <Icon name="pin" size={12} />
                    {mail.location.code}
                  </span>
                </button>
              ))
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
