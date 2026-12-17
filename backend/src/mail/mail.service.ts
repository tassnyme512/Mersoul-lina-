import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

export interface Attachment {
  fileName: string;
  content: Buffer;
  contentType: string;
  /** If present, the image is shown INSIDE the email with <img src="cid:...">. */
  cid?: string;
}

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: Attachment[];
}

/**
 * Sends emails over SMTP.
 * In development, the SMTP server is Mailpit (docker-compose): no email goes out to the Internet,
 * they are all visible at http://localhost:8025.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter;
  private readonly sender: string;

  constructor(config: ConfigService) {
    this.sender = config.get<string>('MAIL_FROM', 'no-reply@startupvillage.tn');
    const user = config.get<string>('SMTP_USER');
    this.transport = nodemailer.createTransport({
      host: config.get<string>('SMTP_HOST', 'localhost'),
      port: Number(config.get('SMTP_PORT', 1025)),
      secure: config.get('SMTP_SECURE') === 'true',
      auth: user ? { user: user, pass: config.get<string>('SMTP_PASSWORD') } : undefined,
      // An unreachable server must fail fast (the send will be retried), not block for 2 minutes.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
    });
  }

  /** Sends the email. Throws if the SMTP server rejects it or cannot be reached. */
  async send(email: Email): Promise<void> {
    await this.transport.sendMail({
      from: `Mersoul'lina · Startup Village <${this.sender}>`,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      attachments: email.attachments?.map((document) => ({
        filename: document.fileName,
        content: document.content,
        contentType: document.contentType,
        cid: document.cid,
      })),
    });
    this.logger.log(`Email sent to ${email.to}: ${email.subject}`);
  }
}
