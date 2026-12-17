'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { loadProfile } from '@/services/authService';
import {
  createSite,
  listSites,
  saveDelays,
  siteDelays,
  updateSite,
  type Delays,
  type SiteRow,
} from '@/services/sitesService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { Icon, type IconName } from '@/shared/icons/Icon';
import { Alert, Button, Field, Modal, PageHeader, Panel, Stepper } from '@/shared/ui';
import styles from './administration.module.css';

/** The 4 steps of the reminder timeline, in order (REL-05). */
const STEPS: { key: keyof Delays; title: string; icon: IconName; color: string }[] = [
  { key: 'reminder1Delay', title: '1re relance', icon: 'email', color: 'var(--ml-age-3)' },
  { key: 'reminder2Delay', title: '2e relance', icon: 'email', color: 'var(--ml-age-7)' },
  { key: 'managerAlertDelay', title: 'Alerte manager', icon: 'alert', color: 'var(--ml-age-10)' },
  { key: 'returnDelay', title: 'Retour proposé', icon: 'returnArrow', color: 'var(--ml-age-15)' },
];

const shortName = (name: string) => name.replace(/^Startup Village\s+/i, '');

/** "Sites and delays" tab: each site sets its own reminder delays and pickup hours. */
export function SitesPage() {
  const { updateProfile } = useAuth();
  const [sites, setSites] = useState<SiteRow[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listSites()
      .then((list) => !cancelled && setSites(list))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [version]);

  const selected = sites?.find((s) => s.id === selectedId) ?? sites?.[0] ?? null;

  return (
    <>
      <PageHeader
        title="Sites et délais"
        subtitle="Chaque site règle ses propres délais de relance"
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" />
            Nouveau site
          </Button>
        }
      />
      {error && <Alert>{error}</Alert>}

      <div className={styles.sitesLayout}>
        <div className={styles.siteCards} role="group" aria-label="Sites">
          {sites?.map((site) => (
            <button
              key={site.id}
              type="button"
              className={styles.siteCard}
              aria-pressed={site.id === selected?.id}
              onClick={() => setSelectedId(site.id)}
            >
              <span className={styles.siteCardTitle}>
                <Icon name="building" size={18} />
                {shortName(site.name)}
                <small>{site.code}</small>
              </span>
              <span className={styles.siteAddress}>
                {site.address}, {site.city}
              </span>
              <span className={styles.siteFigures}>
                <span>
                  <b>{site.companyCount}</b> sociétés
                </span>
                <span>
                  <b>{site.locationCount}</b> emplacements
                </span>
                <span>
                  <b>{site.userCount}</b> comptes
                </span>
              </span>
            </button>
          ))}
        </div>

        {selected && (
          <div className={styles.siteColumn} key={selected.id}>
            <DelaysPanel site={selected} />
            <SiteInfoPanel site={selected} onSaved={() => setVersion((v) => v + 1)} />
          </div>
        )}
      </div>

      {creating && (
        <NewSiteModal
          onClose={() => setCreating(false)}
          onCreated={(site) => {
            setCreating(false);
            setSelectedId(site.id);
            setVersion((v) => v + 1);
            // The new site must appear in the site switch of the navigation bar.
            loadProfile()
              .then(updateProfile)
              .catch(() => undefined);
          }}
        />
      )}
    </>
  );
}

/** Reminder delays of a site: 4 steppers on a timeline, and a concrete example. */
function DelaysPanel({ site }: { site: SiteRow }) {
  const [delays, setDelays] = useState<Delays | null>(null);
  const [saved, setSaved] = useState<Delays | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    siteDelays(site.id)
      .then((value) => {
        if (cancelled) return;
        setDelays(value);
        setSaved(value);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [site.id]);

  const changed = delays && saved && STEPS.some((step) => delays[step.key] !== saved[step.key]);
  const ordered =
    delays &&
    delays.reminder1Delay < delays.reminder2Delay &&
    delays.reminder2Delay < delays.managerAlertDelay &&
    delays.managerAlertDelay < delays.returnDelay;

  async function save() {
    if (!delays) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await saveDelays(site.id, delays);
      setSaved(result);
      setMessage('Délais enregistrés. Ils s’appliquent dès la prochaine tâche de 06:00.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel className={styles.panel}>
      <h2 className={styles.panelTitle}>Délais de relance de {shortName(site.name)}</h2>
      {delays && (
        <>
          <ol className={styles.timeline}>
            {STEPS.map((step) => (
              <li key={step.key}>
                <span className={styles.stepIcon} style={{ background: step.color }}>
                  <Icon name={step.icon} size={18} />
                </span>
                <b>{step.title}</b>
                <small>le courrier a {delays[step.key]} jours</small>
                <Stepper
                  label={`Délai : ${step.title}`}
                  value={delays[step.key]}
                  min={1}
                  max={90}
                  unit="jours"
                  onChange={(value) => setDelays({ ...delays, [step.key]: value })}
                />
              </li>
            ))}
          </ol>
          <p className={styles.example}>
            <Icon name="clock" size={16} />
            Exemple : un courrier reçu le 1er du mois est relancé le {1 + delays.reminder1Delay} et
            le {1 + delays.reminder2Delay}, le manager est alerté le {1 + delays.managerAlertDelay},
            le retour est proposé le {1 + delays.returnDelay}.
          </p>
          {!ordered && (
            <Alert>
              Les délais doivent être croissants : relance 1 &lt; relance 2 &lt; alerte &lt; retour.
            </Alert>
          )}
        </>
      )}
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert>{error}</Alert>}
      <div>
        <Button variant="primary" onClick={save} disabled={!changed || !ordered || busy}>
          <Icon name="check" size={16} />
          Enregistrer les délais
        </Button>
      </div>
    </Panel>
  );
}

/** Address, phone and pickup hours (shown in the email sent to members). */
function SiteInfoPanel({ site, onSaved }: { site: SiteRow; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: site.name,
    address: site.address,
    city: site.city,
    phone: site.phone ?? '',
    pickupHours: site.pickupHours ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await updateSite(site.id, {
        ...form,
        phone: form.phone || undefined,
        pickupHours: form.pickupHours || undefined,
      });
      setMessage('Informations du site enregistrées.');
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel as="form" className={styles.panel} onSubmit={save}>
      <h2 className={styles.panelTitle}>Horaires et coordonnées</h2>
      <Field
        label="Horaires de retrait"
        icon="clock"
        placeholder="Lun – Ven 09:00 – 18:00 · Sam 09:00 – 13:00"
        value={form.pickupHours}
        onChange={(e) => setForm({ ...form, pickupHours: e.target.value })}
      />
      <p className={styles.fieldHint}>Ces horaires figurent dans l&apos;email envoyé au membre.</p>
      <div className={styles.twoColumns}>
        <Field
          label="Nom du site"
          icon="building"
          required
          minLength={2}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Field
          label="Téléphone"
          icon="phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
      </div>
      <div className={styles.twoColumns}>
        <Field
          label="Adresse"
          icon="pin"
          required
          minLength={2}
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
        />
        <Field
          label="Ville"
          required
          minLength={2}
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
        />
      </div>
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert>{error}</Alert>}
      <div>
        <Button type="submit" disabled={busy}>
          <Icon name="check" size={16} />
          Enregistrer
        </Button>
      </div>
    </Panel>
  );
}

/** "New site" window. The default delays (3, 7, 10, 15 days) are created with it. */
function NewSiteModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (site: SiteRow) => void;
}) {
  const [form, setForm] = useState({ code: '', name: '', address: '', city: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(await createSite({ ...form, phone: form.phone || undefined }));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon="building"
      title="Nouveau site"
      subtitle="Délais par défaut : relances à J+3 et J+7, alerte à J+10, retour à J+15"
    >
      <form className={styles.modalForm} onSubmit={save}>
        <div className={styles.codeAndName}>
          <Field
            label="Code"
            required
            placeholder="SFX"
            maxLength={10}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <Field
            label="Nom du site"
            required
            minLength={2}
            placeholder="Startup Village Sfax"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <p className={styles.fieldHint}>
          Le code (2 à 10 majuscules) apparaît dans le numéro des courriers : SFX-20261217-0001.
        </p>
        <div className={styles.twoColumns}>
          <Field
            label="Adresse"
            required
            minLength={2}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <Field
            label="Ville"
            required
            minLength={2}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>
        <Field
          label="Téléphone"
          icon="phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        {error && <Alert>{error}</Alert>}
        <div className={styles.formActions}>
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            <Icon name="check" size={16} />
            Créer le site
          </Button>
        </div>
      </form>
    </Modal>
  );
}
