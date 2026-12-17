import type { Readable } from 'node:stream';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import QRCode from 'qrcode';
import type { Prisma } from '../generated/prisma/client.js';
import { SendStatus, NotificationType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService, type Attachment } from '../mail/mail.service.js';
import { StorageService } from '../storage/storage.service.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import { toPrisma, type Page } from '../common/pagination/pagination.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import {
  managerAlertEmail,
  arrivalEmail,
  pickupConfirmationEmail,
  reminderEmail,
} from './email-templates.js';
import { dueDate, calendarDays } from '../reminders/calendar.js';
import type { NotificationCountersDto, ListNotificationsDto } from './dto/notification.dto.js';

/** After 3 failures, no more automatic retries: someone has to click "Resend". */
export const MAX_ATTEMPTS = 3;

/** A notification pending for more than 30 s missed its immediate send: the scheduled job picks it up. */
const RETRY_DELAY_MS = 30_000;

const WITH_MAIL = {
  mail: {
    select: {
      id: true,
      internalNumber: true,
      siteId: true,
      type: true,
      company: { select: { companyName: true } },
      member: { select: { firstName: true, lastName: true } },
    },
  },
} satisfies Prisma.NotificationInclude;

/**
 * Notifications to recipients (NOT-01 to NOT-03).
 * Each notification is a row of the `notifications` table: this is the required history (NOT-03).
 * Lifecycle: PENDING → SENT, or FAILED (automatic retry every minute, 3 attempts at most).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Sends a notification and records the result. Never throws:
   * a failure is written to the row (status FAILED + message) and will be retried.
   * Returns true if the email went out.
   */
  async send(notificationId: string): Promise<boolean> {
    // "Reserve" the notification: if two sends start at the same time
    // (immediate send + scheduled job), only one gets past this step.
    const current = await this.prisma.notification.findUnique({ where: { id: notificationId } });
    if (!current || current.sendStatus === SendStatus.SENT) return false;
    const reserved = await this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        attempts: current.attempts,
        sendStatus: { not: 'SENT' },
      },
      data: { attempts: { increment: 1 }, sentAt: new Date() },
    });
    if (reserved.count === 0) return false;

    try {
      await this.mail.send(await this.build(notificationId));
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { sendStatus: SendStatus.SENT, error: null, sentAt: new Date() },
      });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to send notification ${notificationId}: ${message}`);
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { sendStatus: SendStatus.FAILED, error: message.slice(0, 500) },
      });
      return false;
    }
  }

  /** Starts the send without waiting: the HTTP response does not wait for the email server. */
  sendInBackground(notificationId: string): void {
    void this.send(notificationId);
  }

  /**
   * Every minute: retry the failed sends.
   * Guarantees the "email received in under a minute" delay (US-03) even after a temporary outage.
   */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'reprise-notifications' })
  async retry(): Promise<number> {
    const toRetry = await this.prisma.notification.findMany({
      where: {
        channel: 'EMAIL',
        attempts: { lt: MAX_ATTEMPTS },
        OR: [
          { sendStatus: SendStatus.FAILED },
          {
            sendStatus: SendStatus.PENDING,
            sentAt: { lt: new Date(Date.now() - RETRY_DELAY_MS) },
          },
        ],
      },
      select: { id: true },
      orderBy: { sentAt: 'asc' },
      take: 20,
    });
    let sent = 0;
    for (const { id } of toRetry) {
      if (await this.send(id)) sent++;
    }
    return sent;
  }

  /** Manual resend from the "Notifications" screen (after 3 failures, or if the recipient did not get it). */
  async resend(user: AuthUser, id: string) {
    const notification = await this.load(user, id);
    if (notification.mail) {
      const status = await this.mailStatus(notification.mail.id);
      // The arrival notice only makes sense while the mail is waiting; the confirmation, once it has been handed over.
      const relevant =
        notification.type === NotificationType.PICKUP_CONFIRMATION
          ? status === 'PICKED_UP'
          : ['NOTIFIED', 'REMINDED', 'TO_RETURN'].includes(status);
      if (!relevant) {
        throw new BadRequestException(
          "Cet email n'est plus d'actualité pour ce courrier : rien à renvoyer.",
        );
      }
    }
    // Start again with a new series of attempts.
    await this.prisma.notification.update({
      where: { id },
      data: { sendStatus: SendStatus.PENDING, attempts: 0, error: null },
    });
    await this.send(id);
    return this.find(user, id);
  }

  /** Notification history (NOT-03), limited to the user's sites. */
  async list(user: AuthUser, filters: ListNotificationsDto): Promise<Page<unknown>> {
    const { page, size, skip, take } = toPrisma(filters);
    const where: Prisma.NotificationWhereInput = {
      mail: {
        ...filterBySites(user),
        ...(filters.siteId ? { siteId: filters.siteId } : {}),
      },
      ...(filters.mailId ? { mailId: filters.mailId } : {}),
      ...(filters.status ? { sendStatus: filters.status } : {}),
      ...(filters.type ? { type: filters.type } : {}),
    };
    const [elements, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        include: WITH_MAIL,
        orderBy: { sentAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { elements, total, page, size };
  }

  /** Number of failed and pending sends: bell badge in the navigation bar. */
  async counters(user: AuthUser, filters: NotificationCountersDto) {
    const mail = {
      ...filterBySites(user),
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
    };
    const [failures, pending] = await Promise.all([
      this.prisma.notification.count({ where: { mail, sendStatus: SendStatus.FAILED } }),
      this.prisma.notification.count({ where: { mail, sendStatus: SendStatus.PENDING } }),
    ]);
    return { failures, pending };
  }

  async find(user: AuthUser, id: string) {
    await this.load(user, id);
    return this.prisma.notification.findUniqueOrThrow({ where: { id }, include: WITH_MAIL });
  }

  private async load(user: AuthUser, id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      include: { mail: { select: { id: true, siteId: true } } },
    });
    if (!notification || !notification.mail) {
      throw new NotFoundException('Notification introuvable.');
    }
    checkSiteAccess(user, notification.mail.siteId);
    return notification;
  }

  private async mailStatus(mailId: string) {
    const { status } = await this.prisma.incomingMail.findUniqueOrThrow({
      where: { id: mailId },
      select: { status: true },
    });
    return status;
  }

  /** Prepares the email of a notification: text, QR code and photos. */
  private async build(notificationId: string) {
    const notification = await this.prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
      include: {
        mail: {
          include: {
            site: true,
            company: { select: { companyName: true } },
            member: { select: { firstName: true } },
            carrier: { select: { name: true } },
            pickupCode: true,
            photos: { orderBy: { capturedAt: 'asc' } },
          },
        },
      },
    });
    const mail = notification.mail;
    if (!mail) {
      throw new Error('This notification is not linked to any mail.');
    }
    if (notification.type === NotificationType.PICKUP_CONFIRMATION) {
      return {
        to: notification.recipientEmail,
        ...(await this.confirmationContent(mail.id)),
      };
    }
    if (notification.type === NotificationType.MANAGER_ALERT) {
      return {
        to: notification.recipientEmail,
        ...(await this.alertContent(mail.id, notification.recipientEmail)),
      };
    }
    const isReminder =
      notification.type === NotificationType.REMINDER_1 ||
      notification.type === NotificationType.REMINDER_2;
    if (!mail.pickupCode) {
      throw new Error('This mail has no pickup code.');
    }

    const confidential =
      mail.type === 'DOCUMENT_CONFIDENTIAL' || mail.confidentiality === 'CONFIDENTIAL';

    // The QR code holds the pickup code: 32 random bytes, impossible to guess (NOT-02).
    const qr = await QRCode.toBuffer(mail.pickupCode.token, {
      type: 'png',
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    const attachments: Attachment[] = [
      {
        fileName: `qr-${mail.internalNumber}.png`,
        content: qr,
        contentType: 'image/png',
        cid: 'qr-retrait',
      },
    ];

    // Reminder (REL-02): the QR code again, without the photos.
    if (isReminder) {
      const settings = await this.prisma.siteSettings.findUnique({
        where: { siteId: mail.siteId },
      });
      const reminderContent = reminderEmail({
        greeting: mail.member?.firstName ?? mail.company.companyName,
        type: mail.type,
        confidential,
        internalNumber: mail.internalNumber,
        receivedAt: mail.receivedAt,
        days: calendarDays(mail.receivedAt),
        last: notification.type === NotificationType.REMINDER_2,
        returnDate: dueDate(mail.receivedAt, settings?.returnDelay ?? 15),
        site: mail.site,
        cidQr: 'qr-retrait',
      });
      return { to: notification.recipientEmail, ...reminderContent, attachments };
    }

    // Attached photos, except for a confidential document (NOT-01).
    const cidPhotos: string[] = [];
    if (!confidential) {
      for (const [index, photo] of mail.photos.entries()) {
        const cid = `photo-${index + 1}`;
        try {
          const file = await this.storage.read(photo.url);
          const extension = photo.url.split('.').pop() ?? 'jpg';
          attachments.push({
            fileName: `photo-${index + 1}.${extension}`,
            content: await toBuffer(file.stream),
            contentType: file.contentType,
            cid,
          });
          cidPhotos.push(cid);
        } catch (error) {
          // An unreadable photo must not block the email: it goes out without it (the QR code matters more).
          this.logger.warn(
            `Photo ${photo.url} not attached to the email for mail ${mail.internalNumber}: ${(error as Error).message}`,
          );
        }
      }
    }

    const content = arrivalEmail({
      greeting: mail.member?.firstName ?? mail.company.companyName,
      forCompany: mail.member ? null : mail.company.companyName,
      type: mail.type,
      urgent: mail.priority === 'URGENT',
      confidential,
      internalNumber: mail.internalNumber,
      receivedAt: mail.receivedAt,
      carrier: mail.carrier?.name ?? null,
      sender: confidential ? null : mail.sender,
      site: mail.site,
      cidQr: 'qr-retrait',
      cidPhotos,
    });
    return { to: notification.recipientEmail, ...content, attachments };
  }

  /** Content of the manager alert (REL-03). */
  private async alertContent(mailId: string, emailManager: string) {
    const [mail, manager] = await Promise.all([
      this.prisma.incomingMail.findUniqueOrThrow({
        where: { id: mailId },
        select: {
          internalNumber: true,
          type: true,
          receivedAt: true,
          site: { select: { name: true } },
          company: { select: { companyName: true } },
          member: { select: { firstName: true, lastName: true } },
          location: { select: { code: true } },
        },
      }),
      this.prisma.user.findUnique({
        where: { email: emailManager },
        select: { firstName: true },
      }),
    ]);
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
    return managerAlertEmail({
      managerFirstName: manager?.firstName ?? 'Madame, Monsieur',
      internalNumber: mail.internalNumber,
      type: mail.type,
      days: calendarDays(mail.receivedAt),
      recipient: mail.member
        ? `${mail.member.firstName} ${mail.member.lastName}`
        : 'Toute la société',
      company: mail.company.companyName,
      location: mail.location.code,
      siteName: mail.site.name,
      link: `${frontendUrl}/reminders`,
    });
  }

  /** Content of the pickup confirmation email (no QR code and no photo). */
  private async confirmationContent(mailId: string) {
    const mail = await this.prisma.incomingMail.findUniqueOrThrow({
      where: { id: mailId },
      select: {
        internalNumber: true,
        type: true,
        site: { select: { name: true } },
        company: { select: { companyName: true } },
        member: { select: { firstName: true } },
        pickup: {
          select: {
            dateTime: true,
            collectorName: true,
            isProxy: true,
            idDocumentType: true,
            idDocumentLastChars: true,
            agent: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
    const pickup = mail.pickup;
    if (!pickup) {
      throw new Error('This mail has no recorded pickup.');
    }
    return pickupConfirmationEmail({
      greeting: mail.member?.firstName ?? mail.company.companyName,
      type: mail.type,
      internalNumber: mail.internalNumber,
      collectorName: pickup.collectorName,
      isProxy: pickup.isProxy,
      agent: `${pickup.agent.firstName} ${pickup.agent.lastName}`,
      idDocumentType: pickup.idDocumentType,
      idDocumentLastChars: pickup.idDocumentLastChars,
      dateTime: pickup.dateTime,
      siteName: mail.site.name,
    });
  }
}

async function toBuffer(stream: Readable): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const chunk of stream) {
    parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(parts);
}
