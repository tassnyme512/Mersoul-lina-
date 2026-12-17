import type { TypeCourrier } from '../common/enums/index.js';

/**
 * Contenu des emails (HTML + texte brut).
 * Styles en ligne : la plupart des logiciels de messagerie ignorent les feuilles de style.
 */

const INDIGO = '#5b5fef';
const ENCRE = '#14142b';
const GRIS = '#5c5c7a';

/** Article + nom du type d'envoi, pour une phrase : « un colis », « une lettre »… */
const TYPE_EN_PHRASE: Record<TypeCourrier, string> = {
  LETTRE: 'une lettre',
  COLIS: 'un colis',
  RECOMMANDE: 'un recommandé',
  CADEAU: 'un cadeau',
  DOCUMENT_CONFIDENTIEL: 'un document confidentiel',
};

/** Évite qu'un nom saisi (ex. « <script> ») soit interprété comme du HTML dans l'email. */
export function echapper(texte: string): string {
  return texte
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

function cadre(titre: string, contenu: string): string {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>${echapper(titre)}</title></head>
<body style="margin:0;padding:24px;background:#eef0fb;font-family:Arial,Helvetica,sans-serif;color:${ENCRE};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;">
    <tr><td style="background:${INDIGO};padding:22px 28px;color:#ffffff;font-size:18px;font-weight:bold;">Mersoul'lina · Startup Village</td></tr>
    <tr><td style="padding:28px;font-size:15px;line-height:1.55;">${contenu}</td></tr>
    <tr><td style="padding:16px 28px;background:#f6f7fd;color:${GRIS};font-size:12px;">
      Cet email est envoyé automatiquement par le bureau d'ordre de Startup Village. Merci de ne pas y répondre.
    </td></tr>
  </table>
</body></html>`;
}

function ligne(libelle: string, valeur: string): string {
  return `<tr><td style="padding:6px 0;color:${GRIS};width:150px;">${libelle}</td><td style="padding:6px 0;font-weight:bold;">${valeur}</td></tr>`;
}

export interface DonneesArrivee {
  /** Prénom du membre, ou nom de la société si le courrier est pour toute la société. */
  salutation: string;
  pourLaSociete: string | null;
  type: TypeCourrier;
  urgent: boolean;
  confidentiel: boolean;
  numeroInterne: string;
  dateReception: Date;
  transporteur: string | null;
  expediteur: string | null;
  site: { nom: string; adresse: string; ville: string; horairesRetrait: string | null };
  /** cid de l'image du QR code, jointe à l'email. */
  cidQr: string;
  /** cid des photos jointes (aucune pour un document confidentiel). */
  cidPhotos: string[];
}

/** Email d'arrivée d'un courrier (NOT-01, US-03, US-04). */
export function emailArrivee(d: DonneesArrivee): { sujet: string; html: string; texte: string } {
  const quoi = TYPE_EN_PHRASE[d.type];
  const lieu = `${d.site.nom}, ${d.site.adresse}, ${d.site.ville}`;
  const horaires = d.site.horairesRetrait ?? "Aux horaires d'ouverture de l'accueil";
  const pour = d.pourLaSociete ? ` pour ${d.pourLaSociete}` : '';
  const sujet = `${d.urgent ? '[Urgent] ' : ''}${majuscule(quoi)} vous attend à l'accueil · ${d.numeroInterne}`;

  const avertissementConfidentiel = d.confidentiel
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

  const html = cadre(
    sujet,
    `<p style="margin:0 0 14px;">Bonjour ${echapper(d.salutation)},</p>
     <p style="margin:0 0 18px;">${majuscule(quoi)} est arrivé${d.type === 'LETTRE' ? 'e' : ''}${echapper(pour)} à l'accueil de <b>${echapper(d.site.nom)}</b>.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${ligne('Numéro', echapper(d.numeroInterne))}
       ${ligne('Reçu le', FORMAT_DATE.format(d.dateReception))}
       ${d.transporteur ? ligne('Transporteur', echapper(d.transporteur)) : ''}
       ${d.expediteur ? ligne('Expéditeur', echapper(d.expediteur)) : ''}
       ${ligne('Où le retirer', echapper(lieu))}
       ${ligne('Horaires', echapper(horaires))}
     </table>
     ${avertissementConfidentiel}
     <div style="margin:24px 0;padding:20px;border-radius:16px;background:#f6f7fd;text-align:center;">
       <img src="cid:${d.cidQr}" alt="QR code de retrait" width="200" height="200" style="width:200px;height:200px;">
       <p style="margin:10px 0 0;font-size:14px;">Présentez ce QR code à l'accueil pour retirer votre envoi.<br>
       <span style="color:${GRIS};font-size:12px;">Il ne fonctionne qu'une seule fois. Ne le partagez pas.</span></p>
     </div>
     ${photos}`,
  );

  const texte = [
    `Bonjour ${d.salutation},`,
    '',
    `${majuscule(quoi)} est arrivé${d.type === 'LETTRE' ? 'e' : ''}${pour} à l'accueil de ${d.site.nom}.`,
    '',
    `Numéro : ${d.numeroInterne}`,
    `Reçu le : ${FORMAT_DATE.format(d.dateReception)}`,
    d.transporteur ? `Transporteur : ${d.transporteur}` : null,
    d.expediteur ? `Expéditeur : ${d.expediteur}` : null,
    `Où le retirer : ${lieu}`,
    `Horaires : ${horaires}`,
    '',
    d.confidentiel
      ? "Document confidentiel : il ne sera remis qu'à vous, sur présentation d'une pièce d'identité."
      : null,
    "Présentez le QR code joint à cet email à l'accueil. Il ne fonctionne qu'une seule fois.",
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { sujet, html, texte };
}

const TYPE_PIECE_EN_CLAIR: Record<string, string> = {
  CIN: 'CIN',
  PASSEPORT: 'Passeport',
  PERMIS: 'Permis de conduire',
  CARTE_SEJOUR: 'Carte de séjour',
  AUTRE: "Pièce d'identité",
};

export interface DonneesConfirmationRetrait {
  salutation: string;
  type: TypeCourrier;
  numeroInterne: string;
  nomRetirant: string;
  estMandataire: boolean;
  agent: string;
  typePiece: string;
  pieceDerniersCaracteres: string;
  dateHeure: Date;
  siteNom: string;
}

/** Email de confirmation de retrait (RET-05, US-07) : date et heure du retrait, QR code désormais invalide. */
export function emailConfirmationRetrait(d: DonneesConfirmationRetrait): {
  sujet: string;
  html: string;
  texte: string;
} {
  const quoi = TYPE_EN_PHRASE[d.type].replace(/^(un|une) /, '');
  const remisA = d.estMandataire ? `${d.nomRetirant} (mandataire)` : d.nomRetirant;
  const quand = FORMAT_DATE.format(d.dateHeure);
  const piece = `${TYPE_PIECE_EN_CLAIR[d.typePiece] ?? d.typePiece} ••• ${d.pieceDerniersCaracteres}`;
  const sujet = `Retrait confirmé : ${d.numeroInterne}`;
  const feminin = d.type === 'LETTRE';
  const html = cadre(
    sujet,
    `<p style="margin:0 0 14px;">Bonjour ${echapper(d.salutation)},</p>
     <p style="margin:0 0 18px;">Votre ${quoi} a bien été remis${feminin ? 'e' : ''} à <b>${echapper(remisA)}</b> le ${quand}, à l'accueil de ${echapper(d.siteNom)}. Son QR code n'est plus valable.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${ligne('Numéro', echapper(d.numeroInterne))}
       ${ligne('Remis par', echapper(d.agent))}
       ${ligne('Pièce vérifiée', echapper(piece))}
       ${ligne('Date et heure', quand)}
     </table>
     <p style="margin:18px 0 0;color:${GRIS};font-size:13px;">Vous n'êtes pas à l'origine de ce retrait ? Contactez l'accueil de Startup Village dans les 48 heures.</p>`,
  );
  const texte = [
    `Bonjour ${d.salutation},`,
    '',
    `Votre ${quoi} a bien été remis${feminin ? 'e' : ''} à ${remisA} le ${quand}, à l'accueil de ${d.siteNom}. Son QR code n'est plus valable.`,
    '',
    `Numéro : ${d.numeroInterne}`,
    `Remis par : ${d.agent}`,
    `Pièce vérifiée : ${piece}`,
    `Date et heure : ${quand}`,
    '',
    "Vous n'êtes pas à l'origine de ce retrait ? Contactez l'accueil de Startup Village dans les 48 heures.",
  ].join('\n');
  return { sujet, html, texte };
}

export interface DonneesRelance {
  salutation: string;
  type: TypeCourrier;
  confidentiel: boolean;
  numeroInterne: string;
  dateReception: Date;
  jours: number;
  /** Deuxième relance : on annonce la date du retour à l'expéditeur. */
  derniere: boolean;
  /** Date (AAAA-MM-JJ) à partir de laquelle le retour à l'expéditeur sera proposé. */
  dateRetour: string;
  site: { nom: string; adresse: string; ville: string; horairesRetrait: string | null };
  cidQr: string;
}

const FORMAT_JOUR = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

/** Relance du destinataire (REL-02) : le courrier attend toujours, avec le QR code à nouveau. */
export function emailRelance(d: DonneesRelance): { sujet: string; html: string; texte: string } {
  const quoi = TYPE_EN_PHRASE[d.type];
  const horaires = d.site.horairesRetrait ?? "Aux horaires d'ouverture de l'accueil";
  const retour = FORMAT_JOUR.format(new Date(`${d.dateRetour}T12:00:00Z`));
  const sujet = `${d.derniere ? 'Dernier rappel' : 'Rappel'} : ${quoi} vous attend depuis ${d.jours} jours · ${d.numeroInterne}`;
  const avertissement = d.derniere
    ? `<p style="margin:18px 0;padding:12px 14px;border-radius:12px;background:#fff4e5;color:#8a4b00;">
         <b>Sans retrait avant le ${retour}</b>, il pourra être retourné à l'expéditeur.
       </p>`
    : '';
  const html = cadre(
    sujet,
    `<p style="margin:0 0 14px;">Bonjour ${echapper(d.salutation)},</p>
     <p style="margin:0 0 18px;">${majuscule(quoi)} vous attend à l'accueil de <b>${echapper(d.site.nom)}</b> depuis le ${FORMAT_DATE.format(d.dateReception)}.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${ligne('Numéro', echapper(d.numeroInterne))}
       ${ligne('Où le retirer', echapper(`${d.site.nom}, ${d.site.adresse}, ${d.site.ville}`))}
       ${ligne('Horaires', echapper(horaires))}
     </table>
     ${avertissement}
     ${
       d.confidentiel
         ? `<p style="margin:18px 0 0;color:${GRIS};font-size:13px;">Document confidentiel : il ne sera remis qu'à vous, sur présentation d'une pièce d'identité.</p>`
         : ''
     }
     <div style="margin:24px 0 0;padding:20px;border-radius:16px;background:#f6f7fd;text-align:center;">
       <img src="cid:${d.cidQr}" alt="QR code de retrait" width="200" height="200" style="width:200px;height:200px;">
       <p style="margin:10px 0 0;font-size:14px;">Votre QR code de retrait, toujours valable.</p>
     </div>`,
  );
  const texte = [
    `Bonjour ${d.salutation},`,
    '',
    `${majuscule(quoi)} vous attend à l'accueil de ${d.site.nom} depuis le ${FORMAT_DATE.format(d.dateReception)}.`,
    `Numéro : ${d.numeroInterne}`,
    `Horaires : ${horaires}`,
    d.derniere ? `Sans retrait avant le ${retour}, il pourra être retourné à l'expéditeur.` : null,
    '',
    "Présentez le QR code joint à cet email à l'accueil.",
  ]
    .filter((l) => l !== null)
    .join('\n');
  return { sujet, html, texte };
}

export interface DonneesAlerteManager {
  prenomManager: string;
  numeroInterne: string;
  type: TypeCourrier;
  jours: number;
  destinataire: string;
  societe: string;
  emplacement: string;
  siteNom: string;
  lien: string;
}

/** Alerte au manager du site (REL-03) : un courrier n'est toujours pas retiré après les relances. */
export function emailAlerteManager(d: DonneesAlerteManager): {
  sujet: string;
  html: string;
  texte: string;
} {
  const sujet = `Alerte : ${d.numeroInterne} non retiré depuis ${d.jours} jours`;
  const html = cadre(
    sujet,
    `<p style="margin:0 0 14px;">Bonjour ${echapper(d.prenomManager)},</p>
     <p style="margin:0 0 18px;">Ce courrier attend toujours à l'accueil de ${echapper(d.siteNom)}, malgré les relances envoyées au destinataire.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;">
       ${ligne('Numéro', echapper(d.numeroInterne))}
       ${ligne('Type', echapper(majuscule(TYPE_EN_PHRASE[d.type].replace(/^(un|une) /, ''))))}
       ${ligne('Destinataire', echapper(`${d.destinataire} · ${d.societe}`))}
       ${ligne('Emplacement', echapper(d.emplacement))}
       ${ligne('En attente depuis', `${d.jours} jours`)}
     </table>
     <p style="margin:24px 0 0;text-align:center;">
       <a href="${echapper(d.lien)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${INDIGO};color:#ffffff;font-weight:bold;text-decoration:none;">Voir les relances</a>
     </p>`,
  );
  const texte = [
    `Bonjour ${d.prenomManager},`,
    '',
    `Le courrier ${d.numeroInterne} (${d.destinataire} · ${d.societe}, emplacement ${d.emplacement}) attend toujours à l'accueil de ${d.siteNom}, depuis ${d.jours} jours.`,
    '',
    `Voir les relances : ${d.lien}`,
  ].join('\n');
  return { sujet, html, texte };
}

/** Email « Mot de passe oublié » : lien valable 30 minutes, utilisable une seule fois. */
export function emailReinitialisation(
  prenom: string,
  lien: string,
): {
  sujet: string;
  html: string;
  texte: string;
} {
  const sujet = 'Réinitialisation de votre mot de passe';
  const html = cadre(
    sujet,
    `<p style="margin:0 0 14px;">Bonjour ${echapper(prenom)},</p>
     <p style="margin:0 0 18px;">Vous avez demandé à changer votre mot de passe Mersoul'lina. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.</p>
     <p style="margin:24px 0;text-align:center;">
       <a href="${echapper(lien)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:${INDIGO};color:#ffffff;font-weight:bold;text-decoration:none;">Choisir un nouveau mot de passe</a>
     </p>
     <p style="margin:0;color:${GRIS};font-size:13px;">Ce lien est valable 30 minutes et ne fonctionne qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe ne change pas.</p>`,
  );
  const texte = [
    `Bonjour ${prenom},`,
    '',
    "Vous avez demandé à changer votre mot de passe Mersoul'lina. Ouvrez ce lien pour en choisir un nouveau :",
    lien,
    '',
    "Ce lien est valable 30 minutes et ne fonctionne qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.",
  ].join('\n');
  return { sujet, html, texte };
}

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}
