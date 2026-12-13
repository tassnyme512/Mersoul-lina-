import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

export interface PieceJointe {
  nomFichier: string;
  contenu: Buffer;
  typeContenu: string;
  /** Si présent, l'image est affichée DANS l'email avec <img src="cid:...">. */
  cid?: string;
}

export interface Email {
  a: string;
  sujet: string;
  html: string;
  texte: string;
  piecesJointes?: PieceJointe[];
}

/**
 * Envoi des emails par SMTP.
 * En développement, le serveur SMTP est Mailpit (docker-compose) : aucun email ne part sur Internet,
 * tous sont visibles sur http://localhost:8025.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter;
  private readonly expediteur: string;

  constructor(config: ConfigService) {
    this.expediteur = config.get<string>('MAIL_FROM', 'no-reply@startupvillage.tn');
    const utilisateur = config.get<string>('SMTP_USER');
    this.transport = nodemailer.createTransport({
      host: config.get<string>('SMTP_HOST', 'localhost'),
      port: Number(config.get('SMTP_PORT', 1025)),
      secure: config.get('SMTP_SECURE') === 'true',
      auth: utilisateur
        ? { user: utilisateur, pass: config.get<string>('SMTP_PASSWORD') }
        : undefined,
      // Un serveur injoignable doit échouer vite (l'envoi sera réessayé), pas bloquer 2 minutes.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
    });
  }

  /** Envoie l'email. Lève une erreur si le serveur SMTP le refuse ou est injoignable. */
  async envoyer(email: Email): Promise<void> {
    await this.transport.sendMail({
      from: `Mersoul'lina · Startup Village <${this.expediteur}>`,
      to: email.a,
      subject: email.sujet,
      html: email.html,
      text: email.texte,
      attachments: email.piecesJointes?.map((piece) => ({
        filename: piece.nomFichier,
        content: piece.contenu,
        contentType: piece.typeContenu,
        cid: piece.cid,
      })),
    });
    this.logger.log(`Email envoyé à ${email.a} : ${email.sujet}`);
  }
}
