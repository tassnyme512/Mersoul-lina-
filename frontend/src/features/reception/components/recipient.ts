import type { Company, MemberWithCompany } from '@/services/referenceDataService';

/**
 * Who the mail is for (step 3):
 * - a member already registered;
 * - a whole company (no member);
 * - a person typed by the receptionist: new, or registered in another company (they changed jobs).
 */
export type Recipient =
  | { kind: 'member'; member: MemberWithCompany }
  | { kind: 'company'; company: Company }
  | {
      kind: 'typed';
      email: string;
      firstName: string;
      lastName: string;
      company: Company | null;
      /** Set when the person was registered in another company and moves to `company`. */
      movedFrom: MemberWithCompany | null;
    };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(text: string) {
  return EMAIL.test(text.trim());
}

/** What is still missing to go on, or null when the recipient is complete. */
export function recipientMissing(recipient: Recipient | null): string | null {
  if (!recipient) return 'Choisissez le destinataire.';
  if (recipient.kind !== 'typed') return null;
  if (!isEmail(recipient.email)) return "Saisissez l'email du destinataire.";
  if (!recipient.firstName.trim() || !recipient.lastName.trim()) {
    return 'Saisissez le prénom et le nom du destinataire.';
  }
  if (!recipient.company) return 'Choisissez la société où il travaille.';
  return null;
}

export function recipientCompany(
  recipient: Recipient | null,
): { id: string; companyName: string } | null {
  if (!recipient) return null;
  if (recipient.kind === 'member') return recipient.member.company;
  return recipient.company;
}

export function recipientName(recipient: Recipient | null): string | null {
  if (!recipient) return null;
  if (recipient.kind === 'member') {
    return `${recipient.member.firstName} ${recipient.member.lastName}`;
  }
  if (recipient.kind === 'company') return 'Toute la société';
  return `${recipient.firstName} ${recipient.lastName}`.trim() || null;
}
