'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createCarrier,
  createLocation,
  deactivateLocation,
  listAllCarriers,
  siteLocations,
  updateCarrier,
  updateLocation,
  type CarrierRow,
  type Location,
} from '@/services/referenceDataService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icon } from '@/shared/icons/Icon';
import {
  Alert,
  Button,
  Field,
  Modal,
  PageHeader,
  Panel,
  SegmentedControl,
  Stepper,
  Switch,
} from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import styles from './administration.module.css';

const shortName = (name: string) => name.replace(/^Startup Village\s+/i, '');

/** "Locations and carriers" tab: shelves of each site, and the delivery companies. */
export function ReferencesPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const sites = user?.sites ?? [];
  const [siteChoice, setSiteChoice] = useState<string | null>(null);
  // The site shown: the one chosen here, otherwise the one of the navigation bar, otherwise the first.
  const siteId = siteChoice ?? (selectedSite !== 'all' ? selectedSite : (sites[0]?.id ?? null));
  const site = sites.find((s) => s.id === siteId);

  return (
    <>
      <PageHeader
        title="Référentiels"
        subtitle="Emplacements de rangement et transporteurs"
        actions={
          sites.length > 1 &&
          siteId && (
            <SegmentedControl
              label="Site des emplacements"
              options={sites.map((s) => ({ value: s.id, label: shortName(s.name) }))}
              value={siteId}
              onChange={setSiteChoice}
            />
          )
        }
      />
      <div className={styles.referencesLayout}>
        {siteId && site && (
          <LocationsPanel key={siteId} siteId={siteId} siteName={shortName(site.name)} />
        )}
        <CarriersPanel />
      </div>
    </>
  );
}

/** Location cards: how full each one is, and its capacity. */
function LocationsPanel({ siteId, siteName }: { siteId: string; siteName: string }) {
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    siteLocations(siteId)
      .then((list) => !cancelled && setLocations(list))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId, version]);

  const used = locations?.reduce((sum, l) => sum + l.occupancy, 0) ?? 0;
  const capacity = locations?.reduce((sum, l) => sum + l.capacity, 0) ?? 0;

  async function remove(location: Location) {
    if (
      !window.confirm(
        `Retirer l'emplacement ${location.code} ? Il ne sera plus proposé à la réception.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deactivateLocation(location.id);
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Panel className={styles.panel}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Emplacements de {siteName}</h2>
        {locations && (
          <span className={styles.counter}>
            {locations.length} emplacements · {used} sur {capacity} occupés
          </span>
        )}
      </div>
      {error && <Alert>{error}</Alert>}
      <div className={styles.locationGrid}>
        {locations?.map((location) => (
          <LocationCard
            key={location.id}
            location={location}
            onRemove={() => remove(location)}
            onError={setError}
          />
        ))}
        <button type="button" className={styles.addLocation} onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} />
          Ajouter un emplacement
        </button>
      </div>
      <p className={styles.footnote}>
        Un emplacement presque plein est signalé en ambre. La capacité se compte en courriers.
      </p>

      {adding && (
        <NewLocationModal
          siteId={siteId}
          siteName={siteName}
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </Panel>
  );
}

function LocationCard({
  location,
  onRemove,
  onError,
}: {
  location: Location;
  onRemove: () => void;
  onError: (message: string) => void;
}) {
  const [capacity, setCapacity] = useState(location.capacity);
  const [savedCapacity, setSavedCapacity] = useState(location.capacity);
  const [busy, setBusy] = useState(false);
  const fill = Math.min(1, location.occupancy / Math.max(1, savedCapacity));
  const almostFull = fill >= 0.8;

  async function save() {
    setBusy(true);
    try {
      await updateLocation(location.id, { capacity });
      setSavedCapacity(capacity);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.locationCard}>
      <div className={styles.locationHead}>
        <b>{location.code}</b>
        <span>
          <b>{location.occupancy}</b>/{savedCapacity}
        </span>
      </div>
      <small>{location.label}</small>
      <div
        className={styles.fillBar}
        role="meter"
        aria-label={`Remplissage de ${location.code}`}
        aria-valuemin={0}
        aria-valuemax={savedCapacity}
        aria-valuenow={location.occupancy}
      >
        <span
          style={{
            width: `${fill * 100}%`,
            background: almostFull ? 'var(--ml-age-3)' : 'var(--ml-primary)',
          }}
        />
      </div>
      <div className={styles.locationFoot}>
        <span>Capacité</span>
        <Stepper
          size="small"
          label={`Capacité de ${location.code}`}
          value={capacity}
          min={Math.max(1, location.occupancy)}
          max={1000}
          onChange={setCapacity}
        />
        {capacity !== savedCapacity ? (
          <button
            type="button"
            className={styles.saveMini}
            onClick={save}
            disabled={busy}
            aria-label={`Enregistrer la capacité de ${location.code}`}
          >
            <Icon name="check" size={14} />
          </button>
        ) : (
          <button
            type="button"
            className={table.iconButton}
            onClick={onRemove}
            disabled={location.occupancy > 0}
            aria-label={`Retirer l'emplacement ${location.code}`}
            title={
              location.occupancy > 0
                ? 'Impossible : des courriers y sont rangés'
                : 'Retirer cet emplacement'
            }
          >
            <Icon name="trash" size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

function NewLocationModal({
  siteId,
  siteName,
  onClose,
  onCreated,
}: {
  siteId: string;
  siteName: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ code: '', label: '', capacity: 8 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createLocation({ siteId, ...form });
      onCreated();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon="pin"
      title="Nouvel emplacement"
      subtitle={`Site ${siteName}`}
    >
      <form className={styles.modalForm} onSubmit={save}>
        <div className={styles.codeAndName}>
          <Field
            label="Code"
            required
            placeholder="D2"
            maxLength={10}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <Field
            label="Description"
            required
            minLength={2}
            placeholder="Étagère D"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          />
        </div>
        <div className={styles.inlineStepper}>
          <span className={styles.legend}>Capacité</span>
          <Stepper
            label="Capacité"
            value={form.capacity}
            min={1}
            max={1000}
            unit="courriers"
            onChange={(capacity) => setForm({ ...form, capacity })}
          />
        </div>
        {error && <Alert>{error}</Alert>}
        <div className={styles.formActions}>
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            <Icon name="check" size={16} />
            Ajouter
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Carriers: shared by every site, with their activity over 30 days. */
function CarriersPanel() {
  const [carriers, setCarriers] = useState<CarrierRow[] | null>(null);
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', trackingUrl: '' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAllCarriers()
      .then((list) => !cancelled && setCarriers(list))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [version]);

  async function toggle(carrier: CarrierRow, active: boolean) {
    setError(null);
    try {
      await updateCarrier(carrier.id, { active });
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createCarrier({ name: form.name, trackingUrl: form.trackingUrl || undefined });
      setForm({ name: '', trackingUrl: '' });
      setAdding(false);
      setVersion((v) => v + 1);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Panel className={styles.panel}>
      <h2 className={styles.panelTitle}>Transporteurs</h2>
      {error && <Alert>{error}</Alert>}
      <table className={table.table}>
        <thead>
          <tr>
            <th>Transporteur</th>
            <th>Courriers (30 j)</th>
            <th>Actif</th>
          </tr>
        </thead>
        <tbody>
          {carriers?.map((carrier) => (
            <tr key={carrier.id} className={carrier.active ? undefined : styles.inactive}>
              <td>
                <div className={table.person}>
                  <span className={styles.carrierBadge} aria-hidden="true">
                    {carrier.name
                      .split(/[\s-]+/)
                      .slice(0, 2)
                      .map((word) => word[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <b>{carrier.name}</b>
                </div>
              </td>
              <td>{carrier.recentMailCount}</td>
              <td>
                <Switch
                  checked={carrier.active}
                  label={`${carrier.name} actif`}
                  onChange={(active) => toggle(carrier, active)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {adding ? (
        <form className={styles.inlineForm} onSubmit={add}>
          <Field
            label="Nom"
            required
            minLength={2}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Field
            label="Page de suivi (facultatif)"
            type="url"
            placeholder="https://"
            value={form.trackingUrl}
            onChange={(e) => setForm({ ...form, trackingUrl: e.target.value })}
          />
          <div className={styles.formActions}>
            <Button onClick={() => setAdding(false)}>Annuler</Button>
            <Button type="submit" variant="primary">
              Ajouter
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button size="small" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} />
            Ajouter un transporteur
          </Button>
        </div>
      )}
    </Panel>
  );
}
