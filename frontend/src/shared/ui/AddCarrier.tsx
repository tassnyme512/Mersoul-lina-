'use client';

import { useState, type KeyboardEvent } from 'react';
import { createCarrier, type Carrier } from '@/services/referenceDataService';
import { Icon } from '../icons/Icon';
import { Chip } from './Chip';
import styles from './ui.module.css';

/**
 * "+ Autre transporteur" chip: opens a small field to add a carrier missing from the list.
 * If the name already exists (case ignored), the server returns that carrier instead of a duplicate.
 */
export function AddCarrier({ onAdded }: { onAdded: (carrier: Carrier) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setName('');
    setError(null);
  }

  async function add() {
    if (name.trim().length < 2) {
      setError('Au moins 2 lettres.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onAdded(await createCarrier({ name: name.trim() }));
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Inside a form: Enter adds the carrier instead of submitting the form, Escape cancels.
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      void add();
    }
    if (e.key === 'Escape') close();
  }

  if (!open) {
    return (
      <Chip onClick={() => setOpen(true)}>
        <Icon name="plus" size={14} />
        Autre transporteur
      </Chip>
    );
  }

  return (
    <span className={styles.addCarrier}>
      <input
        className={styles.addCarrierInput}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Nom du transporteur"
        aria-label="Nom du nouveau transporteur"
        maxLength={60}
        autoFocus
        disabled={busy}
      />
      <button type="button" className={styles.addCarrierOk} onClick={add} disabled={busy}>
        {busy ? 'Ajout…' : 'Ajouter'}
      </button>
      <button type="button" className={styles.addCarrierCancel} onClick={close} disabled={busy}>
        Annuler
      </button>
      {error && (
        <span className={styles.addCarrierError} role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
