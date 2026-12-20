import type { MailType } from '../common/enums/index.js';

/**
 * Email content (HTML + plain text).
 * Inline styles: most email clients ignore style sheets.
 */

/** Startup Village colors: brand blue (darkened for white text), navy, blue-gray. */
const BLUE = '#0a7cb0';
const INK = '#033958';
const GRAY = '#4e6878';

/** Article + name of the item type, for a sentence: "un colis", "une lettre"… */
const TYPE_IN_SENTENCE: Record<MailType, string> = {
  LETTER: 'une lettre',
  PARCEL: 'un colis',
  REGISTERED: 'un recommandé',
  GIFT: 'un cadeau',
  DOCUMENT_CONFIDENTIAL: 'un document confidentiel',
};

/** Prevents an entered name (e.g. "<script>") from being read as HTML in the email. */
export function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Africa/Tunis',
});

function frame(title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>${escape(title)}</title></head>
<body style="margin:0;padding:24px;background:#eef4f8;font-family:Montserrat,Arial,Helvetica,sans-serif;color:${INK};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;">
    <tr><td style="background:${BLUE};padding:22px 28px;color:#ffffff;font-size:18px;font-weight:bold;">Mersoul'lina · Startup Village</td></tr>
    <tr><td style="padding:28px;font-size:15px;line-height:1.55;">${content}</td></tr>
    <tr><td style="padding:16px 28px;background:#f2f8fb;color:${GRAY};font-size:12px;">
      Cet email est envoyé automatiquement par le bureau d'ordre de Startup Village. Merci de ne pas y répondre.
    </td></tr>
  </table>
</body></html>`;
}

function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 0;color:${GRAY};width:150px;">${label}</td><td style="padding:6px 0;font-weight:bold;">${value}</td></tr>`;
}

export interface ArrivalData {
  /** First name of the member, or name of the company if the mail is for the whole company. */
  greeting: string;
  forCompany: string | null;
  type: MailType;
  urgent: boolean;
  confidential: boolean;
  internalNumber: string;
  receivedAt: Date;
  carrier: string | null;
  sender: string | null;
  site: { name: string; address: string; city: string; pickupHours: string | null };
  /** cid of the QR code image attached to the email. */
  cidQr: string;
  /** cid of the attached photos (none for a confidential document). */
  cidPhotos: string[];
}

/** Mail arrival email (NOT-01, US-03, US-04). */
export function arrivalEmail(d: ArrivalData): { subject: string; html: string; text: string } {
  const what = TYPE_IN_SENTENCE[d.type];
  const place = `${d.site.name}, ${d.site.address}, ${d.site.city}`;
  const hours = d.site.pickupHours ?? "Aux horaires d'ouverture de l'accueil";
  const addressedTo = d.forCompany ? ` pour ${d.forCompany}` : '';
  const subject = `${d.urgent ? '[Urgent] ' : ''}${capitalize(what)} vous attend à l'accueil · ${d.internalNumber}`;

  const confidentialWarning = d.confidential
    ? `<p style="margin:18px 0;padding:12px 14px;border-radius:12px;background:#fff4e5;color:#8a4b00;">
         <b>Document confidentiel :</b> il ne sera remis qu'à vous, sur présentation d'une pièce d'identité.
       </p>`
    : '';

  const photos = d.cidPhotos.length
    ? `<p style="margin:22px 0 8px;font-weight:bold;">Photo${d.cidPhotos.length > 1 ? 's' : ''} de l'envoi</p>
       ${d.cidPhotos
         .map(
           (cid) =>
             `<img src="cid:${cid}" alt="Photo de l'envoi" width="240" style="width:240px;max-width:100%;border-radius:12px;margin:0 8px 8px 0;">`,
         )
         .join('')}`
    : '';

  const html = frame(
    subject,
    `<p style="margin:0 0 14px;">Bonjour ${escape(d.greeting)},</p>
     <p style="margin:0 0 18px;">${capitalize(what)} est arrivé${d.type === 'LETTER' ? 'e' : ''}${escape(addressedTo)} à l'accueil de <b>${escape(d.site.name)}</b>.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${row('Numéro', escape(d.internalNumber))}
       ${row('Reçu le', FORMAT_DATE.format(d.receivedAt))}
       ${d.carrier ? row('Carrier', escape(d.carrier)) : ''}
       ${d.sender ? row('Expéditeur', escape(d.sender)) : ''}
       ${row('Où le retirer', escape(place))}
       ${row('Horaires', escape(hours))}
     </table>
     ${confidentialWarning}
     <div style="margin:24px 0;padding:20px;border-radius:16px;background:#f2f8fb;text-align:center;">
       <img src="cid:${d.cidQr}" alt="QR code de retrait" width="200" height="200" style="width:200px;height:200px;">
       <p style="margin:10px 0 0;font-size:14px;">Présentez ce QR code à l'accueil pour retirer votre envoi.<br>
       <span style="color:${GRAY};font-size:12px;">Il ne fonctionne qu'une seule fois. Ne le partagez pas.</span></p>
     </div>
     ${photos}`,
  );

  const text = [
    `Bonjour ${d.greeting},`,
    '',
    `${capitalize(what)} est arrivé${d.type === 'LETTER' ? 'e' : ''}${addressedTo} à l'accueil de ${d.site.name}.`,
    '',
    `Numéro : ${d.internalNumber}`,
    `Reçu le : ${FORMAT_DATE.format(d.receivedAt)}`,
    d.carrier ? `Transporteur : ${d.carrier}` : null,
    d.sender ? `Expéditeur : ${d.sender}` : null,
    `Où le retirer : ${place}`,
    `Horaires : ${hours}`,
    '',
    d.confidential
      ? "Document confidentiel : il ne sera remis qu'à vous, sur présentation d'une pièce d'identité."
      : null,
    "Présentez le QR code joint à cet email à l'accueil. Il ne fonctionne qu'une seule fois.",
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { subject, html, text };
}

const ID_DOCUMENT_TYPE_TEXT: Record<string, string> = {
  CIN: 'CIN',
  PASSPORT: 'Passeport',
  DRIVING_LICENSE: 'Permis de conduire',
  RESIDENCE_PERMIT: 'Carte de séjour',
  OTHER: "Pièce d'identité",
};

export interface PickupConfirmationData {
  greeting: string;
  type: MailType;
  internalNumber: string;
  collectorName: string;
  isProxy: boolean;
  agent: string;
  idDocumentType: string;
  idDocumentLastChars: string;
  dateTime: Date;
  siteName: string;
}

/** Pickup confirmation email (RET-05, US-07): date and time of the pickup, QR code now invalid. */
export function pickupConfirmationEmail(d: PickupConfirmationData): {
  subject: string;
  html: string;
  text: string;
} {
  const what = TYPE_IN_SENTENCE[d.type].replace(/^(un|une) /, '');
  const handedTo = d.isProxy ? `${d.collectorName} (mandataire)` : d.collectorName;
  const when = FORMAT_DATE.format(d.dateTime);
  const document = `${ID_DOCUMENT_TYPE_TEXT[d.idDocumentType] ?? d.idDocumentType} ••• ${d.idDocumentLastChars}`;
  const subject = `Retrait confirmé : ${d.internalNumber}`;
  const feminine = d.type === 'LETTER';
  const html = frame(
    subject,
    `<p style="margin:0 0 14px;">Bonjour ${escape(d.greeting)},</p>
     <p style="margin:0 0 18px;">Votre ${what} a bien été remis${feminine ? 'e' : ''} à <b>${escape(handedTo)}</b> le ${when}, à l'accueil de ${escape(d.siteName)}. Son QR code n'est plus valable.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${row('Numéro', escape(d.internalNumber))}
       ${row('Remis par', escape(d.agent))}
       ${row('Pièce vérifiée', escape(document))}
       ${row('Date et heure', when)}
     </table>
     <p style="margin:18px 0 0;color:${GRAY};font-size:13px;">Vous n'êtes pas à l'origine de ce retrait ? Contactez l'accueil de Startup Village dans les 48 heures.</p>`,
  );
  const text = [
    `Bonjour ${d.greeting},`,
    '',
    `Votre ${what} a bien été remis${feminine ? 'e' : ''} à ${handedTo} le ${when}, à l'accueil de ${d.siteName}. Son QR code n'est plus valable.`,
    '',
    `Numéro : ${d.internalNumber}`,
    `Remis par : ${d.agent}`,
    `Pièce vérifiée : ${document}`,
    `Date et heure : ${when}`,
    '',
    "Vous n'êtes pas à l'origine de ce retrait ? Contactez l'accueil de Startup Village dans les 48 heures.",
  ].join('\n');
  return { subject, html, text };
}

export interface ReminderData {
  greeting: string;
  type: MailType;
  confidential: boolean;
  internalNumber: string;
  receivedAt: Date;
  days: number;
  /** Second reminder: the date of the return to the sender is announced. */
  last: boolean;
  /** Date (YYYY-MM-DD) from which returning to the sender will be proposed. */
  returnDate: string;
  site: { name: string; address: string; city: string; pickupHours: string | null };
  cidQr: string;
}

const DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

/** Reminder to the recipient (REL-02): the mail is still waiting, with the QR code again. */
export function reminderEmail(d: ReminderData): { subject: string; html: string; text: string } {
  const what = TYPE_IN_SENTENCE[d.type];
  const hours = d.site.pickupHours ?? "Aux horaires d'ouverture de l'accueil";
  const returnArrow = DAY_FORMAT.format(new Date(`${d.returnDate}T12:00:00Z`));
  const subject = `${d.last ? 'Dernier rappel' : 'Rappel'} : ${what} vous attend depuis ${d.days} jours · ${d.internalNumber}`;
  const warning = d.last
    ? `<p style="margin:18px 0;padding:12px 14px;border-radius:12px;background:#fff4e5;color:#8a4b00;">
         <b>Sans retrait avant le ${returnArrow}</b>, il pourra être retourné à l'expéditeur.
       </p>`
    : '';
  const html = frame(
    subject,
    `<p style="margin:0 0 14px;">Bonjour ${escape(d.greeting)},</p>
     <p style="margin:0 0 18px;">${capitalize(what)} vous attend à l'accueil de <b>${escape(d.site.name)}</b> depuis le ${FORMAT_DATE.format(d.receivedAt)}.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${row('Numéro', escape(d.internalNumber))}
       ${row('Où le retirer', escape(`${d.site.name}, ${d.site.address}, ${d.site.city}`))}
       ${row('Horaires', escape(hours))}
     </table>
     ${warning}
     ${
       d.confidential
         ? `<p style="margin:18px 0 0;color:${GRAY};font-size:13px;">Document confidentiel : il ne sera remis qu'à vous, sur présentation d'une pièce d'identité.</p>`
         : ''
     }
     <div style="margin:24px 0 0;padding:20px;border-radius:16px;background:#f2f8fb;text-align:center;">
       <img src="cid:${d.cidQr}" alt="QR code de retrait" width="200" height="200" style="width:200px;height:200px;">
       <p style="margin:10px 0 0;font-size:14px;">Votre QR code de retrait, toujours valable.</p>
     </div>`,
  );
  const text = [
    `Bonjour ${d.greeting},`,
    '',
    `${capitalize(what)} vous attend à l'accueil de ${d.site.name} depuis le ${FORMAT_DATE.format(d.receivedAt)}.`,
    `Numéro : ${d.internalNumber}`,
    `Horaires : ${hours}`,
    d.last ? `Sans retrait avant le ${returnArrow}, il pourra être retourné à l'expéditeur.` : null,
    '',
    "Présentez le QR code joint à cet email à l'accueil.",
  ]
    .filter((l) => l !== null)
    .join('\n');
  return { subject, html, text };
}

export interface ManagerAlertData {
  managerFirstName: string;
  internalNumber: string;
  type: MailType;
  days: number;
  recipient: string;
  company: string;
  location: string;
  siteName: string;
  link: string;
}

/** Alert to the site manager (REL-03): a mail has still not been picked up after the reminders. */
export function managerAlertEmail(d: ManagerAlertData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `Alerte : ${d.internalNumber} non retiré depuis ${d.days} jours`;
  const html = frame(
    subject,
    `<p style="margin:0 0 14px;">Bonjour ${escape(d.managerFirstName)},</p>
     <p style="margin:0 0 18px;">Ce courrier attend toujours à l'accueil de ${escape(d.siteName)}, malgré les relances envoyées au destinataire.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${row('Numéro', escape(d.internalNumber))}
       ${row('Type', escape(capitalize(TYPE_IN_SENTENCE[d.type].replace(/^(un|une) /, ''))))}
       ${row('Destinataire', escape(`${d.recipient} · ${d.company}`))}
       ${row('Location', escape(d.location))}
       ${row('En attente depuis', `${d.days} jours`)}
     </table>
     <p style="margin:24px 0 0;text-align:center;">
       <a href="${escape(d.link)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${BLUE};color:#ffffff;font-weight:bold;text-decoration:none;">Voir les relances</a>
     </p>`,
  );
  const text = [
    `Bonjour ${d.managerFirstName},`,
    '',
    `Le courrier ${d.internalNumber} (${d.recipient} · ${d.company}, emplacement ${d.location}) attend toujours à l'accueil de ${d.siteName}, depuis ${d.days} jours.`,
    '',
    `Voir les relances : ${d.link}`,
  ].join('\n');
  return { subject, html, text };
}

/** "Forgot password" email: link valid for 30 minutes, usable only once. */
export function resetEmail(
  firstName: string,
  link: string,
): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = 'Réinitialisation de votre mot de passe';
  const html = frame(
    subject,
    `<p style="margin:0 0 14px;">Bonjour ${escape(firstName)},</p>
     <p style="margin:0 0 18px;">Vous avez demandé à changer votre mot de passe Mersoul'lina. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.</p>
     <p style="margin:24px 0;text-align:center;">
       <a href="${escape(link)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:${BLUE};color:#ffffff;font-weight:bold;text-decoration:none;">Choisir un nouveau mot de passe</a>
     </p>
     <p style="margin:0;color:${GRAY};font-size:13px;">Ce lien est valable 30 minutes et ne fonctionne qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe ne change pas.</p>`,
  );
  const text = [
    `Bonjour ${firstName},`,
    '',
    "Vous avez demandé à changer votre mot de passe Mersoul'lina. Ouvrez ce lien pour en choisir un nouveau :",
    link,
    '',
    "Ce lien est valable 30 minutes et ne fonctionne qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.",
  ].join('\n');
  return { subject, html, text };
}

/** Email sent to a new staff account: link to choose a first password (valid 7 days). */
export function invitationEmail(
  firstName: string,
  link: string,
): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = "Votre compte Mersoul'lina";
  const html = frame(
    subject,
    `<p style="margin:0 0 14px;">Bonjour ${escape(firstName)},</p>
     <p style="margin:0 0 18px;">Un compte Mersoul'lina vient d'être créé pour vous. Cliquez sur le bouton ci-dessous pour choisir votre mot de passe et vous connecter.</p>
     <p style="margin:24px 0;text-align:center;">
       <a href="${escape(link)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:${BLUE};color:#ffffff;font-weight:bold;text-decoration:none;">Activer mon compte</a>
     </p>
     <p style="margin:0;color:${GRAY};font-size:13px;">Ce lien est valable 7 jours et ne fonctionne qu'une fois.</p>`,
  );
  const text = [
    `Bonjour ${firstName},`,
    '',
    "Un compte Mersoul'lina vient d'être créé pour vous. Ouvrez ce lien pour choisir votre mot de passe :",
    link,
    '',
    "Ce lien est valable 7 jours et ne fonctionne qu'une fois.",
  ].join('\n');
  return { subject, html, text };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
