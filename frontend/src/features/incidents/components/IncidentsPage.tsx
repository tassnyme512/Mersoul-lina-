'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  declareIncident,
  incidentNumber,
  incidentSummary,
  listIncidents,
  uploadIncidentPhoto,
  type Incident,
  type IncidentSummary,
} from '@/services/incidentsService';
import type { Page } from '@/services/referenceDataService';
import { useSite } from '@/shared/auth/SiteProvider';
import type { IncidentStatus, IncidentType } from '@/shared/constants/enums';
import { INCIDENT_STATUS_LABELS, INCIDENT_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon, type IconName } from '@/shared/icons/Icon';
import { Alert, Button, Chip, Field, PageHeader, Pagination, Panel, Tag } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { formatWhen } from '@/shared/utils/dates';
import { IncidentModal } from './IncidentModal';
import styles from './incidents.module.css';

const TYPES: { value: IncidentType; icon: IconName }[] = [
  { value: 'DAMAGED', icon: 'alert' },
  { value: 'LOST', icon: 'search' },
  { value: 'WRONG_RECIPIENT', icon: 'person' },
  { value: 'OTHER', icon: 'document' },
];

const FILTERS: { value: IncidentStatus | null; label: string }[] = [
  { value: null, label: 'Tous' },
  { value: 'OPEN', label: 'Ouverts' },
  { value: 'RESOLVED', label: 'Résolus' },
];

const RATE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/**
 * "Incidents" screen (every role): declare an incident on a mail, follow the incidents of the site.
 * A manager or the super administrator closes them from the detail window.
 */
export function IncidentsPage() {
  const { selectedSite } = useSite();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const [status, setStatus] = useState<IncidentStatus | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [result, setResult] = useState<Page<Incident> | null>(null);
  const [summary, setSummary] = useState<IncidentSummary | null>(null);
  const [opened, setOpened] = useState<Incident | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listIncidents({ siteId, status: status ?? undefined, page: pageNumber }),
      incidentSummary(siteId),
    ])
      .then(([page, rate]) => {
        if (cancelled) return;
        setResult(page);
        setSummary(rate);
        setError(null);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId, status, pageNumber, version]);

  return (
    <>
      <PageHeader
        title="Incidents"
        subtitle="Colis abîmés, perdus ou remis à la mauvaise personne"
      />
      {error && <Alert>{error}</Alert>}

      <div className={styles.layout}>
        <DeclarePanel onDeclared={() => setVersion((v) => v + 1)} />

        <div className={styles.right}>
          <Panel className={styles.rate}>
            <p>
              <b>{summary?.rate != null ? RATE.format(summary.rate) : '—'}</b>
              <span>% taux d&apos;incident</span>
            </p>
            <small>
              {summary
                ? `${summary.incidents30} incident${summary.incidents30 > 1 ? 's' : ''} pour ${summary.received30} courriers reçus en 30 jours`
                : '…'}
            </small>
            {summary && summary.open > 0 && <Tag tone="sand">{summary.open} en cours</Tag>}
          </Panel>

          <Panel className={styles.list}>
            <div className={styles.listHead}>
              <h2>Incidents</h2>
              <div role="group" aria-label="Filtrer par état" className={styles.chips}>
                {FILTERS.map((filter) => (
                  <Chip
                    key={filter.label}
                    active={status === filter.value}
                    onClick={() => {
                      setStatus(filter.value);
                      setPageNumber(1);
                    }}
                  >
                    {filter.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div className={styles.scroll}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Type</th>
                    <th>Courrier</th>
                    <th>Société</th>
                    <th>Date</th>
                    <th>État</th>
                  </tr>
                </thead>
                <tbody>
                  {result?.elements.map((incident) => (
                    <tr
                      key={incident.id}
                      className={table.clickable}
                      onClick={() => setOpened(incident)}
                    >
                      <td>
                        <button
                          type="button"
                          className={styles.number}
                          onClick={() => setOpened(incident)}
                        >
                          {incidentNumber(incident)}
                        </button>
                      </td>
                      <td>{INCIDENT_TYPE_LABELS[incident.type]}</td>
                      <td className={styles.mailNumber}>{incident.mail.internalNumber}</td>
                      <td>{incident.mail.company.companyName}</td>
                      <td className={styles.nowrap}>{formatWhen(incident.declaredAt)}</td>
                      <td>
                        <Tag tone={incident.status === 'OPEN' ? 'sand' : 'mint'}>
                          {INCIDENT_STATUS_LABELS[incident.status]}
                        </Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result?.total === 0 && (
              <div className={table.empty}>
                {status ? 'Aucun incident dans cet état.' : 'Aucun incident déclaré.'}
              </div>
            )}
            {result && (
              <Pagination
                page={result.page}
                size={result.size}
                total={result.total}
                onChange={setPageNumber}
              />
            )}
          </Panel>
        </div>
      </div>

      {opened && (
        <IncidentModal
          incident={opened}
          onClose={() => setOpened(null)}
          onResolved={() => {
            setOpened(null);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </>
  );
}

/** Left panel: declaring an incident (type, mail number, what happened, optional photo). */
function DeclarePanel({ onDeclared }: { onDeclared: () => void }) {
  const [type, setType] = useState<IncidentType>('DAMAGED');
  const [mailNumber, setMailNumber] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const incident = await declareIncident({ mailNumber, type, description });
      let note = '';
      if (photo) {
        try {
          await uploadIncidentPhoto(incident.id, photo);
        } catch (err) {
          note = ` La photo n'a pas pu être ajoutée : ${(err as Error).message}`;
        }
      }
      setMessage(`Incident ${incidentNumber(incident)} enregistré.${note}`);
      setMailNumber('');
      setDescription('');
      setPhoto(null);
      onDeclared();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel as="form" className={styles.declare} onSubmit={submit}>
      <h2>Déclarer un incident</h2>
      <div className={styles.types} role="radiogroup" aria-label="Type d'incident">
        {TYPES.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={type === option.value}
            className={styles.typeTile}
            onClick={() => setType(option.value)}
          >
            <Icon name={option.icon} size={20} />
            {INCIDENT_TYPE_LABELS[option.value]}
          </button>
        ))}
      </div>

      <Field
        label="Courrier concerné"
        icon="search"
        required
        placeholder="TUN-20261203-0017"
        value={mailNumber}
        onChange={(e) => setMailNumber(e.target.value)}
      />

      <div>
        <label htmlFor="incident-description" className={styles.label}>
          Ce qui s&apos;est passé
        </label>
        <textarea
          id="incident-description"
          className={styles.textarea}
          required
          minLength={3}
          rows={4}
          placeholder="Carton déchiré à l'angle, contenu visible."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className={styles.photoRow}>
        {preview && (
          <div className={styles.thumbnail}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview (blob:) */}
            <img src={preview} alt="Photo de l'incident" />
            <button type="button" aria-label="Retirer la photo" onClick={() => setPhoto(null)}>
              <Icon name="cross" size={12} />
            </button>
          </div>
        )}
        <label className={styles.addPhoto}>
          <Icon name="camera" />
          {photo ? 'Changer' : 'Photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            hidden
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
        </label>
        <small className={styles.hint}>
          Facultatif, sauf document confidentiel (jamais de photo).
        </small>
      </div>

      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert>{error}</Alert>}
      <Button type="submit" variant="primary" size="large" disabled={busy}>
        <Icon name="check" size={16} />
        {busy ? 'Enregistrement…' : "Enregistrer l'incident"}
      </Button>
    </Panel>
  );
}
