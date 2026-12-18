'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  incidentNumber,
  loadIncidentPhoto,
  resolveIncident,
  type Incident,
} from '@/services/incidentsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { INCIDENT_STATUS_LABELS, INCIDENT_TYPE_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, Modal, Tag } from '@/shared/ui';
import { formatWhen } from '@/shared/utils/dates';
import styles from './incidents.module.css';

/** Detail of an incident; a manager or the super administrator can close it here. */
export function IncidentModal({
  incident,
  onClose,
  onResolved,
}: {
  incident: Incident;
  onClose: () => void;
  onResolved: () => void;
}) {
  const { user } = useAuth();
  const canResolve =
    incident.status === 'OPEN' && (user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [resolution, setResolution] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!incident.hasPhoto) return;
    let url: string | null = null;
    let cancelled = false;
    loadIncidentPhoto(incident.id)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPhotoUrl(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [incident.id, incident.hasPhoto]);

  async function resolve(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await resolveIncident(incident.id, resolution);
      onResolved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon="alert"
      title={`Incident ${incidentNumber(incident)}`}
      subtitle={`${INCIDENT_TYPE_LABELS[incident.type]} · ${incident.mail.company.companyName}`}
    >
      <dl className={styles.facts}>
        <div>
          <dt>Courrier</dt>
          <dd>
            <Link href={`/mails/${incident.mail.id}`}>{incident.mail.internalNumber}</Link>
          </dd>
        </div>
        <div>
          <dt>Déclaré</dt>
          <dd>
            {formatWhen(incident.declaredAt)} par {incident.declaredBy.firstName}{' '}
            {incident.declaredBy.lastName}
          </dd>
        </div>
        <div>
          <dt>État</dt>
          <dd>
            <Tag tone={incident.status === 'OPEN' ? 'sand' : 'mint'}>
              {INCIDENT_STATUS_LABELS[incident.status]}
            </Tag>
          </dd>
        </div>
      </dl>

      <p className={styles.description}>{incident.description}</p>

      {photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- protected image (blob:)
        <img
          className={styles.photo}
          src={photoUrl}
          alt={`Photo de l'incident ${incidentNumber(incident)}`}
        />
      )}

      {incident.status === 'RESOLVED' && (
        <div className={styles.resolved}>
          <Icon name="check" size={16} />
          <div>
            <b>
              Résolu {incident.resolvedAt ? formatWhen(incident.resolvedAt) : ''}
              {incident.resolvedBy &&
                ` par ${incident.resolvedBy.firstName} ${incident.resolvedBy.lastName}`}
            </b>
            <p>{incident.resolution}</p>
          </div>
        </div>
      )}

      {canResolve ? (
        <form className={styles.resolveForm} onSubmit={resolve}>
          <label htmlFor="incident-resolution" className={styles.label}>
            Ce qui a été fait
          </label>
          <textarea
            id="incident-resolution"
            className={styles.textarea}
            required
            minLength={3}
            rows={3}
            placeholder="Société prévenue, réclamation envoyée au transporteur."
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
          />
          {error && <Alert>{error}</Alert>}
          <div className={styles.modalActions}>
            <Button onClick={onClose}>Fermer</Button>
            <Button type="submit" variant="primary" disabled={busy}>
              <Icon name="check" size={16} />
              Marquer comme résolu
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.modalActions}>
          {incident.status === 'OPEN' && (
            <small className={styles.hint}>Le manager du site clôture l&apos;incident.</small>
          )}
          <Button onClick={onClose}>Fermer</Button>
        </div>
      )}
    </Modal>
  );
}
