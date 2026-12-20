import type { AuditEntry } from '@/services/auditService';
import { ROLE_LABELS } from '@/shared/auth/roles';
import {
  CONTRACT_LABELS,
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  MAIL_STATUS_LABELS,
  MAIL_TYPE_LABELS,
  OUTGOING_STATUS_LABELS,
} from '@/shared/constants/labels';
import type { TagTone } from '@/shared/ui';

/** French name of each kind of object written to the log. */
const ENTITIES: Record<string, string> = {
  IncomingMail: 'Courrier',
  Pickup: 'Retrait',
  Company: 'Société',
  Member: 'Membre',
  User: 'Compte',
  Site: 'Site',
  SiteSettings: 'Délais du site',
  Location: 'Emplacement',
  Carrier: 'Transporteur',
  Notification: 'Notification',
  Incident: 'Incident',
  OutgoingMail: 'Envoi',
};

export const entityLabel = (entity: string) => ENTITIES[entity] ?? entity;

/** Label and color of each action. */
const ACTIONS: Record<string, { label: string; tone: TagTone }> = {
  CREATION: { label: 'Création', tone: 'mint' },
  UPDATE: { label: 'Modification', tone: 'blue' },
  DELETION: { label: 'Désactivation', tone: 'red' },
  VALIDATION: { label: 'Validation', tone: 'mint' },
  PHOTOS_ADDED: { label: 'Photos ajoutées', tone: 'neutral' },
  LOGIN: { label: 'Connexion', tone: 'neutral' },
  LOGIN_FAILED: { label: 'Connexion refusée', tone: 'red' },
  RESET_REQUESTED: { label: 'Mot de passe oublié', tone: 'neutral' },
  PASSWORD_RESET: { label: 'Nouveau mot de passe', tone: 'neutral' },
  PASSWORD_CHANGED: { label: 'Mot de passe changé', tone: 'neutral' },
  INVITATION_SENT: { label: 'Invitation', tone: 'blue' },
  REMINDERS_RUN: { label: 'Relances du matin', tone: 'sand' },
  MANUAL_REMINDER: { label: 'Relance manuelle', tone: 'sand' },
  RETURN_VALIDATION: { label: 'Retour validé', tone: 'red' },
  RETURN_POSTPONED: { label: 'Retour reporté', tone: 'sand' },
  RESEND: { label: "Renvoi d'email", tone: 'blue' },
  INCIDENT_RESOLVED: { label: 'Incident résolu', tone: 'mint' },
  FILES_ADDED: { label: 'Pièces jointes', tone: 'neutral' },
  SENT: { label: 'Envoyé', tone: 'blue' },
  DELIVERED: { label: 'Livré', tone: 'mint' },
  // A recipient typed at the front desk (reception, step 3).
  MEMBER_CREATED: { label: 'Destinataire ajouté', tone: 'mint' },
  MEMBER_MOVED: { label: 'Changement de société', tone: 'sand' },
  MEMBER_REACTIVATED: { label: 'Destinataire réactivé', tone: 'blue' },
};

export function actionLabel(entry: AuditEntry): { label: string; tone: TagTone } {
  // A change on a mail is a correction (date of reception, by a manager).
  if (entry.entity === 'IncomingMail' && entry.action === 'UPDATE') {
    return { label: 'Correction', tone: 'sand' };
  }
  if (entry.entity === 'Pickup' && entry.action === 'CREATION') {
    return { label: 'Remise', tone: 'blue' };
  }
  if (entry.entity === 'Incident' && entry.action === 'CREATION') {
    return { label: 'Incident déclaré', tone: 'sand' };
  }
  if (entry.entity === 'Site' && entry.action === 'DELETION') {
    return { label: 'Suppression', tone: 'red' };
  }
  return ACTIONS[entry.action] ?? { label: entry.action, tone: 'neutral' };
}

/** French name of the fields shown in the "before → after" column. */
const FIELDS: Record<string, string> = {
  status: 'Statut',
  receivedAt: 'Réception',
  returnPostponedUntil: 'Retour reporté au',
  type: 'Type',
  priority: 'Priorité',
  companyName: 'Nom',
  taxId: 'Matricule',
  contractType: 'Contrat',
  officeNumber: 'Bureau',
  email: 'Email',
  phone: 'Téléphone',
  firstName: 'Prénom',
  lastName: 'Nom',
  role: 'Rôle',
  active: 'Actif',
  name: 'Nom',
  address: 'Adresse',
  city: 'Ville',
  pickupHours: 'Horaires',
  code: 'Code',
  label: 'Description',
  capacity: 'Capacité',
  trackingNumber: 'Suivi',
  driverPhone: 'N° du livreur',
  recipient: 'Destinataire',
  resolution: 'Solution',
  trackingUrl: 'Suivi',
  reminder1Delay: '1re relance',
  reminder2Delay: '2e relance',
  managerAlertDelay: 'Alerte manager',
  returnDelay: 'Retour',
};

const DELAYS = new Set(['reminder1Delay', 'reminder2Delay', 'managerAlertDelay', 'returnDelay']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/** Every status of the application in French (mail, incident, outgoing item). */
const STATUS_LABELS: Record<string, string> = {
  ...MAIL_STATUS_LABELS,
  ...INCIDENT_STATUS_LABELS,
  ...OUTGOING_STATUS_LABELS,
};

/** A value made readable: enums in French, dates, yes / no. */
function readable(field: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (DELAYS.has(field)) return `${value} jours`;
  const text = String(value);
  if (field === 'status') return STATUS_LABELS[text] ?? text;
  if (field === 'type') {
    return (
      MAIL_TYPE_LABELS[text as keyof typeof MAIL_TYPE_LABELS] ??
      INCIDENT_TYPE_LABELS[text as keyof typeof INCIDENT_TYPE_LABELS] ??
      text
    );
  }
  if (field === 'contractType')
    return CONTRACT_LABELS[text as keyof typeof CONTRACT_LABELS] ?? text;
  if (field === 'role') return ROLE_LABELS[text as keyof typeof ROLE_LABELS] ?? text;
  if (ISO_DATE.test(text)) return DATE.format(new Date(text));
  return text;
}

export interface Change {
  field: string;
  before: string | null;
  after: string | null;
}

/**
 * The fields that changed, in French. Without "before" values (a creation, a validation),
 * only the status is shown: listing every field of a new record would say nothing useful.
 */
export function changes(entry: AuditEntry): Change[] {
  const before = entry.valuesBefore ?? {};
  const after = entry.valuesAfter ?? {};
  const hasBefore = Object.keys(before).length > 0;

  const fields = hasBefore
    ? Object.keys(FIELDS).filter(
        (field) =>
          // Only the fields the service remembered before the change can be compared.
          field in before &&
          field in after &&
          JSON.stringify(before[field] ?? null) !== JSON.stringify(after[field] ?? null),
      )
    : Object.keys(FIELDS).filter((field) => field === 'status' && field in after);

  return fields.map((field) => ({
    field: FIELDS[field],
    before: hasBefore ? readable(field, before[field]) : null,
    after: readable(field, after[field]),
  }));
}
