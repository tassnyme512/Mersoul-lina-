import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { Channel, MailStatus, NotificationType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import type { RecordPickupDto, ListToHandOverDto } from './dto/pickup.dto.js';

/** Statuses of a mail that can be handed over: validated (notified), reminded, or awaiting return. */
export const COLLECTABLE_STATUSES: MailStatus[] = ['NOTIFIED', 'REMINDED', 'TO_RETURN'];

/** What the handover screen needs to know about a mail. */
const FOR_HANDOVER = {
  id: true,
  internalNumber: true,
  siteId: true,
  type: true,
  confidentiality: true,
  priority: true,
  status: true,
  receivedAt: true,
  company: { select: { id: true, companyName: true, email: true } },
  member: { select: { id: true, firstName: true, lastName: true, email: true } },
  location: { select: { code: true, label: true } },
  photos: { select: { id: true }, orderBy: { capturedAt: 'asc' }, take: 1 },
} as const satisfies Prisma.IncomingMailSelect;

type MailForHandover = Prisma.IncomingMailGetPayload<{ select: typeof FOR_HANDOVER }>;

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Africa/Tunis',
});

function isConfidential(mail: Pick<MailForHandover, 'type' | 'confidentiality'>) {
  return mail.type === 'DOCUMENT_CONFIDENTIAL' || mail.confidentiality === 'CONFIDENTIAL';
}

/** A confidential document never shows its photo, not even at the front desk. */
function toResponse(mail: MailForHandover) {
  return {
    ...mail,
    confidential: isConfidential(mail),
    photos: isConfidential(mail) ? [] : mail.photos,
  };
}

/**
 * Pickup of a mail at the counter (RET-01 to RET-07, US-05 to US-07).
 * A recorded pickup can be neither modified nor deleted (RG-7): the table is protected in the database.
 */
@Injectable()
export class PickupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Scanned QR code: returns the mail, or explains why it cannot be handed over (RG-6). */
  async byCode(user: AuthUser, token: string) {
    const code = await this.prisma.pickupCode.findUnique({
      where: { token },
      select: { mail: { select: FOR_HANDOVER } },
    });
    if (!code) {
      throw new NotFoundException(
        "Ce QR code n'est pas reconnu. Recherchez le courrier par son numéro.",
      );
    }
    return this.checkDeliverable(user, code.mail);
  }

  /** Without a QR code: search by internal number (RET-01). The identity is still checked the same way. */
  async byNumber(user: AuthUser, number: string) {
    const mail = await this.prisma.incomingMail.findUnique({
      where: { internalNumber: number.trim().toUpperCase() },
      select: FOR_HANDOVER,
    });
    if (!mail) {
      throw new NotFoundException(`Aucun courrier ne porte le numéro ${number}.`);
    }
    return this.checkDeliverable(user, mail);
  }

  /** Mail waiting for pickup, newest first (like the "Mail" list). */
  async toHandOver(user: AuthUser, filters: ListToHandOverDto) {
    const search = filters.search?.trim();
    const mails = await this.prisma.incomingMail.findMany({
      where: {
        ...filterBySites(user),
        ...(filters.siteId ? { siteId: filters.siteId } : {}),
        ...(filters.companyId ? { companyId: filters.companyId } : {}),
        status: { in: COLLECTABLE_STATUSES },
        pickupId: null,
        ...(search
          ? {
              OR: [
                { internalNumber: { contains: search, mode: 'insensitive' } },
                { company: { companyName: { contains: search, mode: 'insensitive' } } },
                { member: { lastName: { contains: search, mode: 'insensitive' } } },
                { member: { firstName: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      select: FOR_HANDOVER,
      orderBy: { receivedAt: 'desc' },
      take: 50,
    });
    return mails.map(toResponse);
  }

  /**
   * Records the handover (RET-02 to RET-05): checks, signature, server timestamp, IP address, agent.
   * Everything is saved together, or nothing (transaction).
   */
  async save(user: AuthUser, data: RecordPickupDto, ipAddress: string | null) {
    const mails = await this.prisma.incomingMail.findMany({
      where: { id: { in: data.mailIds } },
      select: { ...FOR_HANDOVER, pickupId: true },
    });
    if (mails.length !== data.mailIds.length) {
      throw new NotFoundException('Un des courriers est introuvable.');
    }
    for (const mail of mails) {
      checkSiteAccess(user, mail.siteId);
    }

    const [first] = mails;
    if (mails.some((c) => c.siteId !== first.siteId || c.company.id !== first.company.id)) {
      throw new BadRequestException(
        'Une remise ne concerne qu’une seule société : faites une remise par société.',
      );
    }
    const notDeliverable = mails.filter(
      (c) => !COLLECTABLE_STATUSES.includes(c.status) || c.pickupId !== null,
    );
    if (notDeliverable.length > 0) {
      throw new ConflictException(
        `Ne peut pas être remis : ${notDeliverable.map((c) => c.internalNumber).join(', ')} (déjà remis ou pas encore validé).`,
      );
    }

    // Who is collecting? A member of the company (recipient or colleague), or a named outside person.
    let collectorName: string;
    if (data.memberId) {
      const member = await this.prisma.member.findFirst({
        where: { id: data.memberId, companyId: first.company.id, active: true },
      });
      if (!member) {
        throw new BadRequestException("Cette personne n'est pas un membre actif de la société.");
      }
      collectorName = `${member.firstName} ${member.lastName}`;
    } else {
      const lastName = data.collectorName?.trim();
      if (!lastName) {
        throw new BadRequestException('Indiquez le nom de la personne qui retire.');
      }
      collectorName = lastName;
    }

    // A mail is collected "by its recipient" if it is the named member,
    // or any member of the company for a mail addressed to the whole company.
    const byRecipient = (c: MailForHandover) =>
      data.memberId !== undefined && (c.member === null || c.member.id === data.memberId);

    // RG-5: a confidential document can only be collected by the named recipient.
    const refusedConfidential = mails.filter((c) => isConfidential(c) && !byRecipient(c));
    if (refusedConfidential.length > 0) {
      throw new ForbiddenException(
        `Document confidentiel : seul le destinataire nommé peut le retirer (${refusedConfidential
          .map((c) => c.internalNumber)
          .join(', ')}).`,
      );
    }
    const isProxy = mails.some((c) => !byRecipient(c));

    // RET-03: the signature is kept as an image, in the protected storage.
    const image = Buffer.from(data.signature.split(',')[1], 'base64');
    const SIGNATURE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    if (image.length < 200 || !image.subarray(0, 4).equals(SIGNATURE_PNG)) {
      throw new BadRequestException('La signature est vide ou illisible.');
    }
    const signatureUrl = `retraits/${randomUUID()}.png`;
    await this.storage.save(signatureUrl, image, 'image/png');

    const { pickupId, notificationIds } = await this.prisma.$transaction(async (tx) => {
      // The timestamp (dateTime) is set by the database, never by the user's computer (RET-04).
      const pickup = await tx.pickup.create({
        data: {
          ipAddress: ipAddress ?? 'inconnue',
          signatureUrl,
          idDocumentType: data.idDocumentType,
          idDocumentLastChars: data.idDocumentLastChars,
          collectorName,
          isProxy,
          memberId: data.memberId ?? null,
          agentId: user.id,
        },
      });

      // Condition in the query: if another handover took one of these mails in the meantime, everything is cancelled.
      const handedOver = await tx.incomingMail.updateMany({
        where: {
          id: { in: data.mailIds },
          status: { in: COLLECTABLE_STATUSES },
          pickupId: null,
        },
        data: { status: 'PICKED_UP', pickupId: pickup.id },
      });
      if (handedOver.count !== data.mailIds.length) {
        throw new ConflictException(
          'Un de ces courriers vient d’être remis par ailleurs. Rechargez la page.',
        );
      }

      // RG-6: the QR code can no longer be used.
      await tx.pickupCode.updateMany({
        where: { mailId: { in: data.mailIds }, used: false },
        data: { used: true, usedAt: pickup.dateTime },
      });

      // RET-05: confirmation to the recipient (one email per mail, as for the arrival).
      const ids: string[] = [];
      for (const mail of mails) {
        const notification = await tx.notification.create({
          data: {
            mailId: mail.id,
            channel: Channel.EMAIL,
            type: NotificationType.PICKUP_CONFIRMATION,
            recipientEmail: mail.member?.email ?? mail.company.email,
          },
        });
        ids.push(notification.id);
      }
      return { pickupId: pickup.id, notificationIds: ids };
    });

    for (const id of notificationIds) {
      this.notifications.sendInBackground(id);
    }
    return this.find(user, pickupId);
  }

  /** Proof of pickup: who, when, which ID document, which mails, by which agent. */
  async find(user: AuthUser, id: string) {
    const pickup = await this.prisma.pickup.findUnique({
      where: { id },
      select: {
        id: true,
        dateTime: true,
        ipAddress: true,
        idDocumentType: true,
        idDocumentLastChars: true,
        collectorName: true,
        isProxy: true,
        member: { select: { id: true, firstName: true, lastName: true } },
        agent: { select: { id: true, firstName: true, lastName: true } },
        mails: {
          select: {
            ...FOR_HANDOVER,
            notifications: {
              where: { type: NotificationType.PICKUP_CONFIRMATION },
              select: { id: true, sendStatus: true, recipientEmail: true },
            },
          },
          orderBy: { internalNumber: 'asc' },
        },
      },
    });
    if (!pickup || pickup.mails.length === 0) {
      throw new NotFoundException('Retrait introuvable.');
    }
    const siteId = pickup.mails[0].siteId;
    checkSiteAccess(user, siteId);
    return {
      ...pickup,
      siteId,
      mails: pickup.mails.map((c) => ({
        ...toResponse(c),
        notifications: c.notifications,
      })),
    };
  }

  /** Signature image (protected files: only for people who have access to the site). */
  async readSignature(user: AuthUser, id: string) {
    await this.find(user, id);
    const { signatureUrl } = await this.prisma.pickup.findUniqueOrThrow({
      where: { id },
      select: { signatureUrl: true },
    });
    return this.storage.read(signatureUrl);
  }

  private async checkDeliverable(user: AuthUser, mail: MailForHandover) {
    checkSiteAccess(user, mail.siteId);
    if (mail.status === 'PICKED_UP' || mail.status === 'RETURNED') {
      const pickup = await this.prisma.incomingMail.findUnique({
        where: { id: mail.id },
        select: { pickup: { select: { dateTime: true, collectorName: true } } },
      });
      const detail = pickup?.pickup
        ? ` le ${FORMAT_DATE.format(pickup.pickup.dateTime)}, à ${pickup.pickup.collectorName}`
        : '';
      throw new ConflictException(
        mail.status === 'RETURNED'
          ? `Le courrier ${mail.internalNumber} a été retourné à l'expéditeur.`
          : `QR code déjà utilisé : le courrier ${mail.internalNumber} a été remis${detail}.`,
      );
    }
    if (mail.status === 'RECEIVED') {
      throw new ConflictException(
        `Le courrier ${mail.internalNumber} n'a pas encore été validé : validez-le avant de le remettre.`,
      );
    }
    return toResponse(mail);
  }
}
