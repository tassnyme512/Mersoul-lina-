'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { saveMail, uploadPhotos, validateMail, type Mail } from '@/services/mailsService';
import {
  siteLocations,
  listCarriers,
  type Location,
  type Carrier,
} from '@/services/referenceDataService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { Confidentiality, Priority, MailType } from '@/shared/constants/enums';
import { Icon } from '@/shared/icons/Icon';
import { TYPE_APPEARANCE, Button, PageHeader, Panel } from '@/shared/ui';
import { RecipientPicker } from './RecipientPicker';
import { LocationPicker } from './LocationPicker';
import { PhotoPicker } from './PhotoPicker';
import { CarrierPicker, HAND_DELIVERED } from './CarrierPicker';
import { TypePicker } from './TypePicker';
import { Summary } from './Summary';
import { WizardSteps } from './WizardSteps';
import { STEPS } from './steps';
import { recipientCompany, recipientMissing, recipientName, type Recipient } from './recipient';
import styles from './reception.module.css';

/**
 * "New mail" screen (REC-01 to REC-09, US-02, US-03), one step at a time for the counter tablet:
 * type, carrier, recipient, photos, location. The summary on the right fills in along the way.
 * When "Valider et notifier" is clicked (last step):
 *   1. the mail is recorded (status RECEIVED, internal number assigned by the server);
 *   2. the photos are uploaded;
 *   3. the mail is validated (status NOTIFIED, QR code created, arrival email queued).
 * If a step fails, a new click resumes where it stopped (the mail is never created twice).
 */
export function NewMailPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const site = user?.sites.find((s) => s.id === selectedSite) ?? null;

  const [type, setType] = useState<MailType | null>(null);
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [confidentiality, setConfidentiality] = useState<Confidentiality>('STANDARD');
  const [carrierId, setCarrierId] = useState<string | null>(null);
  const [trackingNumber, setNumberTracking] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [sender, setSender] = useState('');
  const [description, setDescription] = useState('');
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [locationId, setLocationId] = useState<string | null>(null);

  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [inProgress, setInProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Mail | null>(null);
  const [done, setDone] = useState<Mail | null>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    listCarriers()
      .then(setCarriers)
      .catch(() => setCarriers([]));
  }, []);

  useEffect(() => {
    if (!site) return;
    siteLocations(site.id)
      .then(setLocations)
      .catch(() => setLocations([]));
  }, [site, done]);

  if (!site) {
    return (
      <>
        <PageHeader title="Nouveau courrier" />
        <Panel style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Icon name="building" color="var(--ml-primary)" />
          Choisissez d&apos;abord un site dans la barre de navigation (Tunis ou La Charguia).
        </Panel>
      </>
    );
  }

  const confidential = type === 'DOCUMENT_CONFIDENTIAL' || confidentiality === 'CONFIDENTIAL';
  const trackingRequired = type === 'REGISTERED';
  const company = recipientCompany(recipient);

  // What blocks each step (null: the step is complete).
  const blocking = [
    !type ? "Choisissez le type d'envoi." : null,
    !carrierId
      ? 'Choisissez le transporteur.'
      : trackingRequired && !trackingNumber.trim()
        ? 'Un recommandé exige un numéro de suivi.'
        : null,
    recipientMissing(recipient),
    null,
    !locationId ? "Choisissez l'emplacement de rangement." : null,
  ];
  const missing = blocking.find((message) => message !== null) ?? null;
  // The steps that can be opened: up to the first incomplete one.
  const firstIncomplete = blocking.findIndex((message) => message !== null);
  const reachable = firstIncomplete === -1 ? STEPS.length - 1 : firstIncomplete;

  const carrier = carriers.find((t) => t.id === carrierId);
  const location = locations.find((e) => e.id === locationId);
  const carrierText =
    carrierId === HAND_DELIVERED
      ? 'Déposé à la main'
      : carrier
        ? `${carrier.name}${trackingNumber.trim() ? ` · ${trackingNumber.trim()}` : ''}`
        : '—';
  // "Aucune" only once the photo step has been passed: before, nothing is decided yet.
  const photoText = photos.length
    ? `${photos.length} photo${photos.length > 1 ? 's' : ''}`
    : confidential
      ? 'Aucune (confidentiel)'
      : current > 3
        ? 'Aucune'
        : '—';
  const rows = [
    {
      label: 'Type',
      value: type
        ? `${TYPE_APPEARANCE[type].shortLabel} · ${priority === 'URGENT' ? 'urgente' : 'normale'}`
        : '—',
    },
    { label: 'Transporteur', value: carrierText },
    {
      label: 'Pour',
      value: recipientMissing(recipient)
        ? '—'
        : `${recipientName(recipient)} · ${company?.companyName ?? ''}`,
    },
    { label: 'Photos', value: photoText },
    { label: 'Emplacement', value: location?.code ?? '—' },
  ].map((row, index) => ({ ...row, color: STEPS[index].color, done: index < current }));
  const name =
    recipient?.kind === 'company'
      ? recipient.company.companyName
      : recipient?.kind === 'member'
        ? recipient.member.firstName
        : recipient?.firstName || 'Le destinataire';
  const help = confidential
    ? `${name} reçoit un email avec son QR code de retrait, sans photo ni description.`
    : `${name} reçoit un email avec la photo et son QR code de retrait.`;

  const lastStep = current === STEPS.length - 1;
  function next() {
    if (blocking[current] === null && !lastStep) setCurrent(current + 1);
  }

  async function validate() {
    if (missing || !type || !company || !recipient || !locationId || !site) return;
    setError(null);
    try {
      let mail = draft;
      if (!mail) {
        setInProgress('Enregistrement…');
        mail = await saveMail({
          siteId: site.id,
          type,
          priority,
          confidentiality,
          carrierId: carrierId && carrierId !== HAND_DELIVERED ? carrierId : undefined,
          trackingNumber: trackingNumber.trim() || undefined,
          driverPhone: carrierId !== HAND_DELIVERED ? driverPhone.trim() || undefined : undefined,
          sender: sender.trim() || undefined,
          description: confidential ? undefined : description.trim() || undefined,
          companyId: company.id,
          memberId: recipient.kind === 'member' ? recipient.member.id : undefined,
          recipient:
            recipient.kind === 'typed'
              ? {
                  email: recipient.email.trim(),
                  firstName: recipient.firstName.trim(),
                  lastName: recipient.lastName.trim(),
                }
              : undefined,
          locationId,
        });
        setDraft(mail);
      }
      if (!confidential && photos.length > 0 && mail.photos.length === 0) {
        setInProgress('Envoi des photos…');
        mail = await uploadPhotos(mail.id, photos);
        setDraft(mail);
      }
      setInProgress('Validation…');
      setDone(await validateMail(mail.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setInProgress(null);
    }
  }

  function restart() {
    setType(null);
    setPriority('NORMAL');
    setConfidentiality('STANDARD');
    setCarrierId(null);
    setNumberTracking('');
    setDriverPhone('');
    setSender('');
    setDescription('');
    setRecipient(null);
    setPhotos([]);
    setLocationId(null);
    setDraft(null);
    setDone(null);
    setError(null);
    setCurrent(0);
  }

  if (done) {
    return (
      <>
        <PageHeader
          title="Courrier enregistré"
          subtitle="Le destinataire va recevoir son email de notification."
        />
        <Panel className={styles.success}>
          <span className={styles.legend}>Numéro interne</span>
          <span className={styles.successNumber}>{done.internalNumber}</span>
          <span>
            {TYPE_APPEARANCE[done.type].shortLabel} pour{' '}
            <b>
              {done.member
                ? `${done.member.firstName} ${done.member.lastName}`
                : done.company.companyName}
            </b>
            , rangé en <b>{done.location.code}</b>.
          </span>
          <div className={styles.actions}>
            <Button variant="primary" onClick={restart}>
              <Icon name="plus" />
              Enregistrer un autre courrier
            </Button>
            <Link href={`/mails/${done.id}`}>
              <Button>Voir le courrier</Button>
            </Link>
          </div>
        </Panel>
      </>
    );
  }

  // Once the mail is recorded (after a photo or validation error), its data can no longer be changed.
  const locked = draft !== null;

  return (
    <>
      <PageHeader
        title="Nouvelle arrivée"
        subtitle={`Site de ${site.name.replace(/^Startup Village\s+/i, '')} · étape ${current + 1} sur ${STEPS.length}`}
      />
      <WizardSteps
        current={current}
        values={rows.map((row) => row.value)}
        reachable={locked ? current : reachable}
        onOpen={setCurrent}
      />
      <div className={styles.grid}>
        <form
          className={styles.column}
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <fieldset
            disabled={locked || inProgress !== null}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            {current === 0 && (
              <TypePicker
                type={type}
                priority={priority}
                confidentiality={confidentiality}
                onType={(value) => {
                  setType(value);
                  if (value === 'DOCUMENT_CONFIDENTIAL') setConfidentiality('CONFIDENTIAL');
                }}
                onPriority={setPriority}
                onConfidentiality={setConfidentiality}
              />
            )}
            {current === 1 && (
              <CarrierPicker
                carriers={carriers}
                carrierId={carrierId}
                trackingNumber={trackingNumber}
                trackingRequired={trackingRequired}
                sender={sender}
                description={description}
                confidential={confidential}
                onSender={setSender}
                onDescription={setDescription}
                onCarrier={setCarrierId}
                onNumberTracking={setNumberTracking}
                driverPhone={driverPhone}
                onDriverPhone={setDriverPhone}
                onCarrierAdded={(added) => {
                  // The new carrier joins the list (in alphabetical order) and is selected.
                  setCarriers((list) =>
                    list.some((c) => c.id === added.id)
                      ? list
                      : [...list, added].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
                  );
                  setCarrierId(added.id);
                }}
              />
            )}
            {current === 2 && (
              <RecipientPicker siteId={site.id} recipient={recipient} onChange={setRecipient} />
            )}
            {current === 3 && (
              <PhotoPicker photos={photos} confidential={confidential} onChange={setPhotos} />
            )}
            {current === 4 && (
              <LocationPicker
                locations={locations}
                locationId={locationId}
                onChange={setLocationId}
              />
            )}
          </fieldset>

          <div className={styles.wizardNav}>
            <Button
              type="button"
              onClick={() => setCurrent(current - 1)}
              disabled={current === 0 || locked}
              className={current === 0 ? styles.hidden : undefined}
            >
              Retour
            </Button>
            {blocking[current] && <span className={styles.blocking}>{blocking[current]}</span>}
            {!lastStep && (
              <Button variant="primary" type="submit" disabled={blocking[current] !== null}>
                Suivant : {STEPS[current + 1].label.toLowerCase()}
                <Icon name="send" size={16} />
              </Button>
            )}
          </div>
        </form>

        <Summary
          siteCode={site.code}
          rows={rows}
          ready={missing === null}
          final={lastStep}
          missing={locked ? null : missing}
          inProgress={inProgress}
          error={error}
          help={help}
          onValidate={validate}
        />
      </div>
    </>
  );
}
