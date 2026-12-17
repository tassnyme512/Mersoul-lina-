'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { saveMail, uploadPhotos, validateMail, type Mail } from '@/services/mailsService';
import {
  siteLocations,
  listCarriers,
  type Location,
  type Member,
  type Company,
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
import styles from './reception.module.css';

/**
 * "New mail" screen (REC-01 to REC-09, US-02, US-03).
 * When "Valider et notifier" is clicked:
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
  const [sender, setSender] = useState('');
  const [description, setDescription] = useState('');
  const [company, setCompany] = useState<Company | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [locationId, setLocationId] = useState<string | null>(null);

  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [inProgress, setInProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Mail | null>(null);
  const [done, setDone] = useState<Mail | null>(null);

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
          <Icon name="building" color="var(--ml-indigo)" />
          Choisissez d&apos;abord un site dans la barre de navigation (Tunis ou La Charguia).
        </Panel>
      </>
    );
  }

  const confidential = type === 'DOCUMENT_CONFIDENTIAL' || confidentiality === 'CONFIDENTIAL';
  const trackingRequired = type === 'REGISTERED';
  const missing = !type
    ? "Choisissez le type d'envoi."
    : trackingRequired && !trackingNumber.trim()
      ? 'Un recommandé exige un numéro de suivi.'
      : !company
        ? 'Choisissez la société destinataire.'
        : !locationId
          ? "Choisissez l'emplacement de rangement."
          : null;

  const carrier = carriers.find((t) => t.id === carrierId);
  const location = locations.find((e) => e.id === locationId);
  const rows = [
    {
      label: 'Type',
      value: type
        ? `${TYPE_APPEARANCE[type].shortLabel} · ${priority === 'URGENT' ? 'urgente' : 'normal'}`
        : '—',
    },
    {
      label: 'Transporteur',
      value: carrierId === HAND_DELIVERED ? 'Déposé à la main' : (carrier?.name ?? '—'),
    },
    {
      label: 'Pour',
      value: member ? `${member.firstName} ${member.lastName}` : company ? 'Toute la société' : '—',
    },
    { label: 'Société', value: company?.companyName ?? '—' },
    { label: 'Photos', value: confidential ? 'Aucune (confidentiel)' : String(photos.length) },
    { label: 'Emplacement', value: location?.code ?? '—' },
  ];
  const recipient = member ? member.firstName : (company?.companyName ?? 'Le destinataire');
  const help = confidential
    ? `${recipient} reçoit un email avec son QR code de retrait, sans photo ni description.`
    : `${recipient} reçoit un email avec la photo et son QR code de retrait.`;

  async function validate() {
    if (missing || !type || !company || !locationId || !site) return;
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
          sender: sender.trim() || undefined,
          description: confidential ? undefined : description.trim() || undefined,
          companyId: company.id,
          memberId: member?.id,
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
    setSender('');
    setDescription('');
    setCompany(null);
    setMember(null);
    setPhotos([]);
    setLocationId(null);
    setDraft(null);
    setDone(null);
    setError(null);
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
        title="Nouveau courrier"
        subtitle={`Cinq étapes, une seule page · site de ${site.name.replace(/^Startup Village\s+/i, '')}`}
      />
      <div className={styles.grid}>
        <fieldset
          disabled={locked || inProgress !== null}
          className={styles.column}
          style={{ border: 0, padding: 0, margin: 0 }}
        >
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
          />
          <RecipientPicker
            siteId={site.id}
            company={company}
            memberId={member?.id ?? null}
            onCompany={setCompany}
            onMember={setMember}
          />
          <PhotoPicker photos={photos} confidential={confidential} onChange={setPhotos} />
          <LocationPicker locations={locations} locationId={locationId} onChange={setLocationId} />
        </fieldset>

        <Summary
          siteCode={site.code}
          rows={rows}
          ready={missing === null}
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
