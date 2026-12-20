'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { createOutgoing, uploadOutgoingFiles, type OutgoingMail } from '@/services/outgoingService';
import {
  listCarriers,
  searchCompanies,
  type Carrier,
  type Company,
} from '@/services/referenceDataService';
import { AddCarrier, Alert, Button, Chip, Field, Panel } from '@/shared/ui';
import { FilePicker } from './FilePicker';
import { Steps } from './Steps';
import styles from './outgoing.module.css';

/** "Hand delivered": no carrier. */
const BY_HAND = 'hand';

/** Right column: recording a new item (status PREPARED). */
export function NewOutgoingForm({
  siteId,
  onCreated,
}: {
  siteId: string;
  onCreated: (outgoing: OutgoingMail) => void;
}) {
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [results, setResults] = useState<Company[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [recipient, setRecipient] = useState('');
  const [address, setAddress] = useState('');
  const [carrierId, setCarrierId] = useState<string>(BY_HAND);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [scan, setScan] = useState<File | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listCarriers()
      .then(setCarriers)
      .catch(() => setCarriers([]));
  }, []);

  // Company search 250 ms after the last keystroke.
  useEffect(() => {
    const text = companySearch.trim();
    if (company || text.length < 2) return;
    const timer = setTimeout(() => {
      searchCompanies(siteId, text)
        .then((page) => setResults(page.elements))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [companySearch, siteId, company]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!company) {
      setError('Choisissez la société expéditrice dans la liste.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let outgoing = await createOutgoing({
        siteId,
        companyId: company.id,
        recipient,
        address,
        carrierId: carrierId === BY_HAND ? undefined : carrierId,
        trackingNumber: trackingNumber.trim() || undefined,
        driverPhone: carrierId !== BY_HAND ? driverPhone.trim() || undefined : undefined,
      });
      if (scan || proof) {
        outgoing = await uploadOutgoingFiles(outgoing.id, {
          scan: scan ?? undefined,
          proof: proof ?? undefined,
        });
      }
      onCreated(outgoing);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const showResults = !company && companySearch.trim().length >= 2;

  return (
    <Panel as="form" className={styles.side} onSubmit={submit}>
      <h2>Enregistrer un envoi</h2>

      <div className={styles.autocomplete}>
        <Field
          label="Société expéditrice"
          icon="building"
          required
          placeholder="Tapez au moins 2 lettres"
          value={companySearch}
          autoComplete="off"
          onChange={(e) => {
            setCompanySearch(e.target.value);
            setCompany(null);
          }}
        />
        {showResults && (
          <ul className={styles.results} role="listbox" aria-label="Sociétés trouvées">
            {results.map((result) => (
              <li key={result.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    setCompany(result);
                    setCompanySearch(result.companyName);
                    setResults([]);
                  }}
                >
                  {result.companyName}
                  {result.officeNumber && <small> · Bureau {result.officeNumber}</small>}
                </button>
              </li>
            ))}
            {results.length === 0 && <li className={styles.noResult}>Aucune société trouvée.</li>}
          </ul>
        )}
      </div>

      <Field
        label="Destinataire externe"
        icon="person"
        required
        minLength={2}
        placeholder="Cabinet Haddad"
        value={recipient}
        onChange={(e) => setRecipient(e.target.value)}
      />
      <Field
        label="Adresse"
        icon="pin"
        required
        minLength={5}
        placeholder="12 rue de la Liberté, 3000 Sfax"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />

      <div>
        <span className={styles.legend}>Transporteur</span>
        <div className={styles.carriers} role="group" aria-label="Transporteur">
          <Chip active={carrierId === BY_HAND} onClick={() => setCarrierId(BY_HAND)}>
            Main propre
          </Chip>
          {carriers.map((carrier) => (
            <Chip
              key={carrier.id}
              active={carrierId === carrier.id}
              onClick={() => setCarrierId(carrier.id)}
            >
              {carrier.name}
            </Chip>
          ))}
          <AddCarrier
            onAdded={(added) => {
              // The new carrier joins the list (in alphabetical order) and is selected.
              setCarriers((list) =>
                list.some((c) => c.id === added.id)
                  ? list
                  : [...list, added].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
              );
              setCarrierId(added.id);
            }}
          />
        </div>
      </div>
      {carrierId !== BY_HAND && (
        <Field
          label="Numéro du livreur (facultatif)"
          icon="phone"
          type="tel"
          inputMode="tel"
          placeholder="Ex. : 22 333 444"
          maxLength={30}
          autoComplete="off"
          value={driverPhone}
          onChange={(e) => setDriverPhone(e.target.value)}
        />
      )}
      <Field
        label="Numéro de suivi"
        icon="scan"
        placeholder="À saisir à l'envoi"
        value={trackingNumber}
        onChange={(e) => setTrackingNumber(e.target.value)}
      />

      <div>
        <span className={styles.legend}>Pièces jointes</span>
        <div className={styles.fileTiles}>
          <FilePicker label="Scan du document" icon="document" file={scan} onChange={setScan} />
          <FilePicker label="Preuve de dépôt" icon="check" file={proof} onChange={setProof} />
        </div>
      </div>

      <Steps status="PREPARED" />

      {error && <Alert>{error}</Alert>}
      <Button type="submit" variant="primary" size="large" disabled={busy}>
        {busy ? 'Enregistrement…' : "Enregistrer l'envoi"}
      </Button>
    </Panel>
  );
}
