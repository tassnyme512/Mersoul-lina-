'use client';

import { useState, type FormEvent } from 'react';
import {
  loadOutgoingFile,
  markDelivered,
  markSent,
  uploadOutgoingFiles,
  type FileKind,
  type OutgoingMail,
} from '@/services/outgoingService';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, Field, Panel } from '@/shared/ui';
import { formatWhen } from '@/shared/utils/dates';
import { FilePicker } from './FilePicker';
import { OutgoingStatusTag } from './OutgoingStatusTag';
import { Steps } from './Steps';
import styles from './outgoing.module.css';

/** Right column: an item, its attachments and the next step (sent, then delivered). */
export function OutgoingDetail({
  outgoing,
  canWrite,
  onChanged,
}: {
  outgoing: OutgoingMail;
  canWrite: boolean;
  onChanged: (outgoing: OutgoingMail) => void;
}) {
  const [trackingNumber, setTrackingNumber] = useState(outgoing.trackingNumber ?? '');
  const [scan, setScan] = useState<File | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<OutgoingMail>) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function send(e: FormEvent) {
    e.preventDefault();
    void run(() => markSent(outgoing.id, trackingNumber.trim() || undefined));
  }

  /** Opens the file in a new tab (the request carries the login token). */
  async function open(kind: FileKind) {
    const tab = window.open('', '_blank');
    try {
      const blob = await loadOutgoingFile(outgoing.id, kind);
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      tab?.close();
      setError((err as Error).message);
    }
  }

  const trackingLink =
    outgoing.carrier?.trackingUrl && outgoing.trackingNumber ? outgoing.carrier.trackingUrl : null;

  return (
    <Panel className={styles.side} aria-label={`Envoi ${outgoing.internalNumber}`}>
      <div className={styles.detailHead}>
        <div>
          <small>Envoi</small>
          <h2>{outgoing.internalNumber}</h2>
        </div>
        <OutgoingStatusTag status={outgoing.status} />
      </div>

      <Steps status={outgoing.status} />

      <dl className={styles.facts}>
        <div>
          <dt>Société</dt>
          <dd>{outgoing.company.companyName}</dd>
        </div>
        <div>
          <dt>Destinataire</dt>
          <dd>
            {outgoing.recipient}
            <small>{outgoing.address}</small>
          </dd>
        </div>
        <div>
          <dt>Transporteur</dt>
          <dd>
            {outgoing.carrier?.name ?? 'Main propre'}
            {outgoing.trackingNumber && (
              <small>
                Suivi{' '}
                {trackingLink ? (
                  <a href={trackingLink} target="_blank" rel="noreferrer">
                    {outgoing.trackingNumber}
                  </a>
                ) : (
                  outgoing.trackingNumber
                )}
              </small>
            )}
            {outgoing.driverPhone && (
              <small>
                Livreur <a href={`tel:${outgoing.driverPhone}`}>{outgoing.driverPhone}</a>
              </small>
            )}
          </dd>
        </div>
        <div>
          <dt>Historique</dt>
          <dd>
            <small>
              Préparé {formatWhen(outgoing.createdAt)} par {outgoing.registeredBy.firstName}
            </small>
            {outgoing.sentAt && <small>Envoyé {formatWhen(outgoing.sentAt)}</small>}
            {outgoing.deliveredAt && <small>Livré {formatWhen(outgoing.deliveredAt)}</small>}
          </dd>
        </div>
      </dl>

      <div>
        <span className={styles.legend}>Pièces jointes</span>
        <div className={styles.fileTiles}>
          {outgoing.hasScan ? (
            <button type="button" className={styles.fileTile} onClick={() => open('scan')}>
              <Icon name="document" size={18} />
              <b>Scan du document</b>
              <small>Ouvrir</small>
            </button>
          ) : canWrite ? (
            <FilePicker label="Scan du document" icon="document" file={scan} onChange={setScan} />
          ) : (
            <span className={styles.noFile}>Pas de scan</span>
          )}
          {outgoing.hasDepositProof ? (
            <button type="button" className={styles.fileTile} onClick={() => open('proof')}>
              <Icon name="check" size={18} />
              <b>Preuve de dépôt</b>
              <small>Ouvrir</small>
            </button>
          ) : canWrite ? (
            <FilePicker label="Preuve de dépôt" icon="check" file={proof} onChange={setProof} />
          ) : (
            <span className={styles.noFile}>Pas de preuve de dépôt</span>
          )}
        </div>
        {(scan || proof) && (
          <Button
            size="small"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const updated = await uploadOutgoingFiles(outgoing.id, {
                  scan: scan ?? undefined,
                  proof: proof ?? undefined,
                });
                setScan(null);
                setProof(null);
                return updated;
              })
            }
          >
            <Icon name="upload" size={16} />
            Joindre {scan && proof ? 'les fichiers' : 'le fichier'}
          </Button>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      {canWrite && outgoing.status === 'PREPARED' && (
        <form className={styles.nextStep} onSubmit={send}>
          <Field
            label="Numéro de suivi"
            icon="scan"
            placeholder={outgoing.carrier ? 'Donné par le transporteur' : 'Facultatif'}
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
          />
          <Button type="submit" variant="primary" size="large" disabled={busy}>
            <Icon name="send" size={16} />
            Marquer comme envoyé
          </Button>
        </form>
      )}
      {canWrite && outgoing.status === 'SENT' && (
        <Button
          variant="primary"
          size="large"
          disabled={busy}
          onClick={() => run(() => markDelivered(outgoing.id))}
        >
          <Icon name="check" size={16} />
          Marquer comme livré
        </Button>
      )}
    </Panel>
  );
}
