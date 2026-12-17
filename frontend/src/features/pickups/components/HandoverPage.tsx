'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { findMail } from '@/services/mailsService';
import { companyMembers, type Member } from '@/services/referenceDataService';
import {
  mailByNumber,
  mailsToHandOver,
  recordHandover,
  type MailToHandOver,
} from '@/services/pickupsService';
import type { IdDocumentType } from '@/shared/constants/enums';
import { ID_DOCUMENT_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import {
  Alert,
  TYPE_APPEARANCE,
  Button,
  Field,
  SegmentedControl,
  PageHeader,
  MailTypeIcon,
  Panel,
  Chip,
} from '@/shared/ui';
import { PickupSteps } from './PickupSteps';
import { SignaturePad, type SignaturePadRef } from './SignaturePad';
import { recipientName } from './ScanPage';
import styles from './pickups.module.css';

/** Number of "other mails" shown before the "See the others" button. */
const VISIBLE_OTHERS = 6;

const DOCUMENTS: IdDocumentType[] = [
  'CIN',
  'PASSPORT',
  'DRIVING_LICENSE',
  'RESIDENCE_PERMIT',
  'OTHER',
];

/**
 * "Counter handover" screen (RET-02 to RET-07, US-06):
 * 1. the mails to hand over (several possible for the same company, a single signature);
 * 2. who comes to collect them (the recipient or a proxy);
 * 3. the ID document (type + last 4 characters);
 * 4. the signature.
 */
export function HandoverPage() {
  const settings = useSearchParams();
  const router = useRouter();
  const requestedIds = useMemo(
    () => (settings.get('mails') ?? '').split(',').filter(Boolean),
    [settings],
  );
  const idsQr = useMemo(
    () => new Set((settings.get('qr') ?? '').split(',').filter(Boolean)),
    [settings],
  );

  const [candidates, setCandidates] = useState<MailToHandOver[] | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [allOthers, setAllOthers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mode, setMode] = useState<'RECIPIENT' | 'PROXY'>('RECIPIENT');
  const [memberId, setMemberId] = useState<string | null>(null);
  const [proxyName, setProxyName] = useState('');
  const [idDocumentType, setTypeDocument] = useState<IdDocumentType>('CIN');
  const [chars, setChars] = useState(['', '', '', '']);
  const [signed, setSigned] = useState(false);
  const signature = useRef<SignaturePadRef>(null);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  const [inProgress, setInProgress] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Loading: the first mail gives the company; its other pending mails are offered.
  useEffect(() => {
    if (requestedIds.length === 0) return;
    let cancelled = false;
    (async () => {
      try {
        // The requested mails, checked one by one (the server says why one of them cannot be handed over).
        const requested = await Promise.all(
          requestedIds.map(async (id) => mailByNumber((await findMail(id)).internalNumber)),
        );
        const first = requested[0];
        const [pending, page] = await Promise.all([
          mailsToHandOver({ siteId: first.siteId, companyId: first.company.id }),
          companyMembers(first.company.id),
        ]);
        if (cancelled) return;
        if (requested.some((c) => c.company.id !== first.company.id)) {
          setLoadError('Une remise ne concerne qu’une seule société.');
          return;
        }
        setCandidates([...requested, ...pending.filter((c) => !requestedIds.includes(c.id))]);
        setSelection(requested.map((c) => c.id));
        setMembers(page.elements);
        setMemberId(first.member?.id ?? page.elements[0]?.id ?? null);
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Chargement impossible.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [requestedIds]);

  const selected = (candidates ?? []).filter((c) => selection.includes(c.id));
  const others = (candidates ?? []).filter((c) => !selection.includes(c.id));
  const confidential = selected.some((c) => c.confidential);
  const effectiveMode = confidential ? 'RECIPIENT' : mode;
  const document = chars.join('');

  // RG-5: a confidential document can only be handed over to its named recipient.
  const blockedConfidential = selected.filter(
    (c) => c.confidential && c.member && c.member.id !== memberId,
  );

  const missing =
    selected.length === 0
      ? 'Choisissez au moins un courrier.'
      : effectiveMode === 'RECIPIENT' && !memberId
        ? 'Choisissez la personne qui retire.'
        : effectiveMode === 'PROXY' && proxyName.trim().length < 2
          ? 'Indiquez le nom du mandataire.'
          : blockedConfidential.length > 0
            ? `Document confidentiel : seul ${recipientName(blockedConfidential[0])} peut le retirer.`
            : document.length !== 4
              ? 'Saisissez les 4 derniers caractères de la pièce.'
              : !signed
                ? 'Faites signer la personne qui retire.'
                : null;

  function typeChar(index: number, value: string) {
    const propre = value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    // Pasting "4821" in the first box fills all four.
    if (propre.length > 1) {
      const next = propre.slice(0, 4 - index).split('');
      setChars((current) =>
        current.map((c, i) => (i >= index && i < index + next.length ? next[i - index] : c)),
      );
      boxes.current[Math.min(index + next.length, 3)]?.focus();
      return;
    }
    setChars((current) => current.map((c, i) => (i === index ? propre : c)));
    if (propre && index < 3) boxes.current[index + 1]?.focus();
  }

  function touchBox(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !chars[index] && index > 0) {
      boxes.current[index - 1]?.focus();
    }
  }

  async function confirm() {
    const image = signature.current?.image();
    if (missing || !image) return;
    setInProgress(true);
    setError(null);
    try {
      const pickup = await recordHandover({
        mailIds: selection,
        ...(effectiveMode === 'RECIPIENT'
          ? { memberId: memberId ?? undefined }
          : { collectorName: proxyName.trim() }),
        idDocumentType,
        idDocumentLastChars: document,
        signature: image,
      });
      router.replace(`/pickups/proof/${pickup.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "La remise n'a pas pu être enregistrée.");
      setInProgress(false);
    }
  }

  if (loadError || requestedIds.length === 0) {
    return (
      <>
        <PageHeader title="Remise au comptoir" />
        <Alert>{loadError ?? 'Aucun courrier choisi.'}</Alert>
        <div style={{ marginTop: 16 }}>
          <Link href="/pickups">
            <Button>
              <Icon name="scan" size={16} />
              Scanner un QR code
            </Button>
          </Link>
        </div>
      </>
    );
  }
  if (!candidates) return null;

  const recipient = selected[0] ? recipientName(selected[0]) : '';
  const doneSteps = 1 + (document.length === 4 ? 1 : 0) + (signed ? 1 : 0);

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <PageHeader
          title="Remise au comptoir"
          subtitle={`${recipient} · ${selected[0]?.company.companyName ?? ''}`}
        />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 14 }}>
          <Link href="/pickups">
            <Button>
              <Icon name="scan" size={16} />
              Scanner un autre QR code
            </Button>
          </Link>
          <PickupSteps done={doneSteps} />
        </div>
      </div>

      <div className={styles.handoverGrid}>
        <Panel>
          <div className={styles.step}>
            <span className={styles.number}>1</span>
            <h2>Courriers à remettre</h2>
            {selected.length > 1 && (
              <span className={styles.stepHelp}>Une seule signature pour tous</span>
            )}
          </div>
          <div className={styles.mailList}>
            {selected.map((mail) => (
              <div key={mail.id} className={styles.mailRow}>
                <span className={styles.mailIcon}>
                  <MailTypeIcon type={mail.type} />
                </span>
                <div>
                  <b>{mail.internalNumber}</b>
                  <small>
                    {recipientName(mail)} · {TYPE_APPEARANCE[mail.type].shortLabel} ·{' '}
                    {mail.location.code}
                  </small>
                </div>
                {idsQr.has(mail.id) ? (
                  <span className={`${styles.badge} ${styles.badgeQr}`}>
                    <Icon name="scan" size={13} />
                    QR valide
                  </span>
                ) : (
                  <span className={`${styles.badge} ${styles.numberBadge}`}>Numéro saisi</span>
                )}
                {selected.length > 1 && (
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`Retirer ${mail.internalNumber} de la remise`}
                    onClick={() => setSelection((s) => s.filter((id) => id !== mail.id))}
                  >
                    <Icon name="cross" size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {others.length > 0 && (
            <>
              <div className={styles.note} style={{ marginTop: 14 }}>
                <Icon name="plus" size={15} />
                Autres courriers en attente pour {selected[0]?.company.companyName} :
              </div>
              <div className={styles.additions}>
                {(allOthers ? others : others.slice(0, VISIBLE_OTHERS)).map((mail) => (
                  <Chip key={mail.id} onClick={() => setSelection((s) => [...s, mail.id])}>
                    {mail.internalNumber} · {recipientName(mail)}
                  </Chip>
                ))}
                {!allOthers && others.length > VISIBLE_OTHERS && (
                  <Button size="small" onClick={() => setAllOthers(true)}>
                    Voir les {others.length - VISIBLE_OTHERS} autres
                  </Button>
                )}
              </div>
            </>
          )}
        </Panel>

        <Panel>
          <div className={styles.step}>
            <span className={styles.number}>3</span>
            <h2>Pièce d&apos;identité</h2>
          </div>
          <div className={styles.fields}>
            <SegmentedControl
              label="Type de pièce"
              value={idDocumentType}
              onChange={setTypeDocument}
              options={DOCUMENTS.map((p) => ({ value: p, label: ID_DOCUMENT_TYPE_LABELS[p] }))}
            />
            <span className={styles.legend}>Quatre derniers caractères du numéro</span>
            <div
              className={styles.boxes}
              role="group"
              aria-label="Quatre derniers caractères du numéro de la pièce"
            >
              {chars.map((char, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    boxes.current[index] = element;
                  }}
                  value={char}
                  onChange={(e) => typeChar(index, e.target.value)}
                  onKeyDown={(e) => touchBox(index, e)}
                  onFocus={(e) => e.target.select()}
                  inputMode="text"
                  autoComplete="off"
                  aria-label={`Caractère ${index + 1} sur 4`}
                />
              ))}
            </div>
            <span className={styles.note}>
              <Icon name="lock" size={14} />
              On ne garde jamais le numéro complet, ni de copie de la pièce.
            </span>
          </div>
        </Panel>

        <Panel>
          <div className={styles.step}>
            <span className={styles.number}>2</span>
            <h2>Qui vient les retirer ?</h2>
          </div>
          <div className={styles.fields}>
            <SegmentedControl
              label="Qui retire"
              value={effectiveMode}
              onChange={setMode}
              options={[
                { value: 'RECIPIENT', label: 'Le destinataire' },
                { value: 'PROXY', label: 'Un mandataire', disabled: confidential },
              ]}
            />
            {effectiveMode === 'RECIPIENT' ? (
              <>
                <span className={styles.legend}>Membre de {selected[0]?.company.companyName}</span>
                <div className={styles.additions} style={{ marginTop: 0 }}>
                  {members.map((member) => (
                    <Chip
                      key={member.id}
                      active={memberId === member.id}
                      onClick={() => setMemberId(member.id)}
                    >
                      {member.firstName} {member.lastName}
                    </Chip>
                  ))}
                </div>
              </>
            ) : (
              <Field
                label="Nom complet du mandataire"
                icon="person"
                value={proxyName}
                onChange={(e) => setProxyName(e.target.value)}
                placeholder="Prénom et nom, comme sur la pièce d'identité"
                autoComplete="off"
              />
            )}
            {confidential && (
              <span className={styles.note}>
                <Icon name="lock" size={14} />
                Document confidentiel : seul le destinataire nommé peut le retirer.
              </span>
            )}
          </div>
        </Panel>

        <Panel>
          <div className={styles.step}>
            <span className={styles.number}>4</span>
            <h2>Signature</h2>
            <span className={styles.stepHelp}>À signer sur l&apos;écran</span>
          </div>
          <SignaturePad ref={signature} onChange={setSigned} />
        </Panel>
      </div>

      {error && (
        <div style={{ marginTop: 16 }}>
          <Alert>{error}</Alert>
        </div>
      )}

      <div className={styles.confirmBar}>
        <div>
          <b>
            Confirmer la remise de {selected.length} courrier
            {selected.length > 1 ? 's' : ''}
          </b>
          <small>
            {missing ??
              "L'heure du serveur, votre adresse IP et votre nom sont enregistrés. Une remise ne peut plus être modifiée."}
          </small>
        </div>
        <button
          type="button"
          className={styles.confirmButton}
          disabled={missing !== null || inProgress}
          onClick={confirm}
        >
          <Icon name="check" size={16} />
          {inProgress ? 'Enregistrement…' : 'Confirmer la remise'}
        </button>
      </div>
    </>
  );
}
