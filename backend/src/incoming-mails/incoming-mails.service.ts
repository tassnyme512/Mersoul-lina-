import { randomBytes, randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import {
  Channel,
  Confidentiality,
  MailStatus,
  MailType,
  NotificationType,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { StorageService } from '../storage/storage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import { toPrisma } from '../common/pagination/pagination.js';
import { calendarDays, tunisDate } from '../reminders/calendar.js';
import { nextNumber, dayPrefix } from './numbering.js';
import type { CreateMailDto, ListMailsDto, RecipientDto } from './dto/mail.dto.js';

/** Statuses of a mail that is still physically at the front desk. */
export const IN_STOCK_STATUSES: MailStatus[] = ['RECEIVED', 'NOTIFIED', 'REMINDED', 'TO_RETURN'];

/** Photos: 5 at most per mail, common image formats. */
export const MAX_PHOTOS = 5;
export const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** What the API returns for a mail: the mail and a summary of its relations. */
const WITH_LINKS = {
  site: { select: { id: true, code: true, name: true } },
  company: { select: { id: true, companyName: true, contractType: true } },
  member: { select: { id: true, lastName: true, firstName: true, email: true } },
  location: { select: { id: true, code: true, label: true } },
  carrier: { select: { id: true, name: true } },
  registeredBy: { select: { id: true, lastName: true, firstName: true } },
  photos: { select: { id: true, capturedAt: true }, orderBy: { capturedAt: 'asc' } },
  // The pickup, once the mail has been handed over (task 8). Never the signature itself: it has its own route.
  pickup: {
    select: {
      id: true,
      dateTime: true,
      collectorName: true,
      isProxy: true,
      idDocumentType: true,
      idDocumentLastChars: true,
      agent: { select: { firstName: true, lastName: true } },
    },
  },
} as const satisfies Prisma.IncomingMailInclude;

type MailWithLinks = Prisma.IncomingMailGetPayload<{ include: typeof WITH_LINKS }>;

/** A mail is confidential through its type OR through its confidentiality. */
function isConfidential(mail: { type: MailType; confidentiality: Confidentiality }) {
  return mail.type === 'DOCUMENT_CONFIDENTIAL' || mail.confidentiality === 'CONFIDENTIAL';
}

/** Display rule: a confidential document exposes neither a description nor a photo (specification §2). */
function toResponse(mail: MailWithLinks) {
  if (isConfidential(mail)) {
    return { ...mail, description: null, photos: [] };
  }
  return mail;
}

@Injectable()
export class IncomingMailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Records a mail that arrived at the front desk (US-02): status RECEIVED, internal number and date set by the server.
   * Checks every rule before writing anything.
   */
  async create(user: AuthUser, data: CreateMailDto) {
    checkSiteAccess(user, data.siteId);

    // A confidential document always has the "confidential" confidentiality.
    const confidentiality: Confidentiality =
      data.type === 'DOCUMENT_CONFIDENTIAL' ? 'CONFIDENTIAL' : (data.confidentiality ?? 'STANDARD');
    const trackingNumber = data.trackingNumber?.trim() || null;
    const description = data.description?.trim() || null;

    if (data.type === 'REGISTERED' && !trackingNumber) {
      throw new BadRequestException('Un recommandé exige un numéro de suivi.'); // RG-4
    }
    if (description && isConfidential({ type: data.type, confidentiality })) {
      throw new BadRequestException('Un document confidentiel ne doit pas avoir de description.');
    }

    if (data.memberId && data.recipient) {
      throw new BadRequestException(
        'Choisissez un membre existant ou saisissez un destinataire, pas les deux.',
      );
    }
    await this.checkLinks(data);
    const memberId = data.recipient
      ? await this.resolveRecipient(user, data.companyId, data.recipient)
      : (data.memberId ?? null);

    const site = await this.prisma.site.findUniqueOrThrow({ where: { id: data.siteId } });
    const receivedAt = new Date();
    const prefix = dayPrefix(site.code, receivedAt);

    // Two receptionists can validate at the same moment: if the number has just been taken,
    // the database rejects the duplicate and the next one is computed again.
    for (let attempt = 1; attempt <= 5; attempt++) {
      const last = await this.prisma.incomingMail.findFirst({
        where: { internalNumber: { startsWith: prefix } },
        orderBy: { internalNumber: 'desc' },
        select: { internalNumber: true },
      });
      try {
        const mail = await this.prisma.incomingMail.create({
          data: {
            internalNumber: nextNumber(prefix, last?.internalNumber ?? null),
            receivedAt,
            siteId: data.siteId,
            type: data.type,
            priority: data.priority ?? 'NORMAL',
            confidentiality,
            trackingNumber,
            driverPhone: data.driverPhone?.trim() || null,
            sender: data.sender?.trim() || null,
            description,
            companyId: data.companyId,
            memberId,
            locationId: data.locationId,
            carrierId: data.carrierId ?? null,
            registeredById: user.id,
          },
          include: WITH_LINKS,
        });
        return toResponse(mail);
      } catch (error) {
        const duplicate =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!duplicate || attempt === 5) throw error;
      }
    }
    throw new ConflictException('Impossible de générer un numéro interne. Réessayez.');
  }

  /**
   * Finds or records the person typed at the front desk, in the chosen company, and returns their id.
   * Only the site of that company is searched: the same email on another site is another person.
   * The change is written to the audit log (the request itself is logged as a mail creation).
   */
  private async resolveRecipient(user: AuthUser, companyId: string, recipient: RecipientDto) {
    const email = recipient.email.trim().toLowerCase();
    const names = { firstName: recipient.firstName.trim(), lastName: recipient.lastName.trim() };
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const known = await this.prisma.member.findMany({
      where: { email: { equals: email, mode: 'insensitive' }, company: { siteId: company.siteId } },
      orderBy: [{ active: 'desc' }, { updatedAt: 'desc' }],
    });

    // Already in this company (possibly deactivated): reuse them.
    const here = known.find((member) => member.companyId === companyId);
    if (here) {
      if (!here.active) {
        const member = await this.prisma.member.update({
          where: { id: here.id },
          data: { active: true },
        });
        await this.logMember(user, company.siteId, 'MEMBER_REACTIVATED', here, member);
      }
      return here.id;
    }

    // Known in another company of the site: they now work here, the member is moved.
    // Their earlier mail keeps its company (the mail stores it), so the history stays correct.
    const elsewhere = known[0];
    if (elsewhere) {
      const member = await this.prisma.member.update({
        where: { id: elsewhere.id },
        data: { ...names, companyId, active: true },
      });
      await this.logMember(user, company.siteId, 'MEMBER_MOVED', elsewhere, member);
      return member.id;
    }

    const member = await this.prisma.member.create({ data: { ...names, email, companyId } });
    await this.logMember(user, company.siteId, 'MEMBER_CREATED', null, member);
    return member.id;
  }

  private logMember(
    user: AuthUser,
    siteId: string,
    action: string,
    before: unknown,
    after: { id: string },
  ) {
    return this.audit.save({
      action,
      entity: 'Member',
      entityId: after.id,
      userId: user.id,
      siteId,
      valuesBefore: before,
      valuesAfter: after,
    });
  }

  /** Checks that the company, the member, the location and the carrier match the site. */
  private async checkLinks(data: CreateMailDto) {
    const [company, member, location, carrier] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: data.companyId } }),
      data.memberId ? this.prisma.member.findUnique({ where: { id: data.memberId } }) : null,
      this.prisma.location.findUnique({
        where: { id: data.locationId },
        include: {
          _count: { select: { mails: { where: { status: { in: IN_STOCK_STATUSES } } } } },
        },
      }),
      data.carrierId ? this.prisma.carrier.findUnique({ where: { id: data.carrierId } }) : null,
    ]);

    if (!company || !company.active || company.siteId !== data.siteId) {
      throw new BadRequestException("La société n'existe pas sur ce site ou n'est plus active.");
    }
    if (data.memberId && (!member || !member.active || member.companyId !== data.companyId)) {
      throw new BadRequestException(
        "Le membre ne fait pas partie de cette société ou n'est plus actif.",
      );
    }
    if (!location || !location.active || location.siteId !== data.siteId) {
      throw new BadRequestException("L'emplacement n'existe pas sur ce site ou n'est plus actif.");
    }
    if (location._count.mails >= location.capacity) {
      throw new ConflictException(
        `L'emplacement ${location.code} est plein. Choisissez-en un autre.`,
      );
    }
    if (data.carrierId && (!carrier || !carrier.active)) {
      throw new BadRequestException("Le transporteur n'existe pas ou n'est plus actif.");
    }
  }

  /** List of the mails of the user's sites, newest first. */
  async list(user: AuthUser, filters: ListMailsDto) {
    const { page, size, skip, take } = toPrisma(filters);
    const search = filters.search?.trim();
    const where: Prisma.IncomingMailWhereInput = {
      ...filterBySites(user),
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.locationId ? { locationId: filters.locationId } : {}),
      ...(filters.companyId ? { companyId: filters.companyId } : {}),
      ...(filters.urgent ? { priority: 'URGENT' } : {}),
      ...(search
        ? {
            OR: [
              { internalNumber: { contains: search, mode: 'insensitive' } },
              { trackingNumber: { contains: search, mode: 'insensitive' } },
              { company: { companyName: { contains: search, mode: 'insensitive' } } },
              { member: { lastName: { contains: search, mode: 'insensitive' } } },
              { member: { firstName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.incomingMail.findMany({
        where,
        include: WITH_LINKS,
        orderBy: { receivedAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.incomingMail.count({ where }),
    ]);
    return { elements: rows.map(toResponse), total, page, size };
  }

  /** Number of mails per status (filter badges of the "Mail" screen). */
  async counters(user: AuthUser, siteId?: string) {
    const groups = await this.prisma.incomingMail.groupBy({
      by: ['status'],
      where: { ...filterBySites(user), ...(siteId ? { siteId } : {}) },
      _count: { _all: true },
    });
    const byStatus = Object.fromEntries(
      Object.values(MailStatus).map((status) => [status, 0]),
    ) as Record<MailStatus, number>;
    for (const group of groups) {
      byStatus[group.status] = group._count._all;
    }
    const pending = IN_STOCK_STATUSES.reduce((sum, status) => sum + byStatus[status], 0);
    return { byStatus, pending, total: Object.values(byStatus).reduce((a, b) => a + b, 0) };
  }

  /**
   * The front desk's day ("Accueil" screen): arrivals and handovers since midnight (Tunis time),
   * mail waiting (of which more than 7 days), outgoing items to prepare and open incidents.
   */
  async today(user: AuthUser, siteId?: string) {
    if (siteId) checkSiteAccess(user, siteId);
    const sites = { ...filterBySites(user), ...(siteId ? { siteId } : {}) };
    const now = new Date();
    // Tunisia stays at UTC+1 all year: midnight in Tunis is 23:00 UTC the day before.
    const midnight = new Date(Date.parse(`${tunisDate(now)}T00:00:00+01:00`));

    const [received, pickedUp, pending, outgoingToPrepare, openIncidents] = await Promise.all([
      this.prisma.incomingMail.groupBy({
        by: ['type'],
        where: { ...sites, receivedAt: { gte: midnight } },
        _count: { _all: true },
      }),
      this.prisma.incomingMail.findMany({
        where: { ...sites, pickup: { dateTime: { gte: midnight } } },
        select: { receivedAt: true, pickup: { select: { dateTime: true } } },
      }),
      this.prisma.incomingMail.findMany({
        where: { ...sites, status: { in: IN_STOCK_STATUSES }, pickupId: null },
        select: { receivedAt: true },
      }),
      this.prisma.outgoingMail.count({ where: { ...sites, status: 'PREPARED' } }),
      this.prisma.incident.count({ where: { mail: sites, status: 'OPEN' } }),
    ]);

    const byType = Object.fromEntries(Object.values(MailType).map((type) => [type, 0])) as Record<
      MailType,
      number
    >;
    for (const group of received) byType[group.type] = group._count._all;
    const hours = pickedUp.map(
      (mail) => (mail.pickup!.dateTime.getTime() - mail.receivedAt.getTime()) / 3_600_000,
    );

    return {
      received: { total: received.reduce((sum, g) => sum + g._count._all, 0), byType },
      pickedUp: {
        total: pickedUp.length,
        averageHours: hours.length
          ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length)
          : null,
      },
      pending: {
        total: pending.length,
        over7Days: pending.filter((mail) => calendarDays(mail.receivedAt, now) > 7).length,
      },
      outgoingToPrepare,
      openIncidents,
    };
  }

  /** One mail, with its relations. Checks that the user has access to its site. */
  async find(user: AuthUser, id: string) {
    return toResponse(await this.load(user, id));
  }

  private async load(user: AuthUser, id: string) {
    const mail = await this.prisma.incomingMail.findUniqueOrThrow({
      where: { id },
      include: WITH_LINKS,
    });
    checkSiteAccess(user, mail.siteId);
    return mail;
  }

  /** Adds photos of the item (REC-06), only before validation and never for a confidential item. */
  async addPhotos(user: AuthUser, id: string, files: Express.Multer.File[]) {
    const mail = await this.load(user, id);
    if (!files?.length) {
      throw new BadRequestException('Aucune photo reçue.');
    }
    if (isConfidential(mail)) {
      throw new BadRequestException('Un document confidentiel ne doit pas être photographié.');
    }
    if (mail.status !== 'RECEIVED') {
      throw new BadRequestException('Les photos ne peuvent être ajoutées qu’avant la validation.');
    }
    if (mail.photos.length + files.length > MAX_PHOTOS) {
      throw new BadRequestException(`${MAX_PHOTOS} photos au maximum par courrier.`);
    }
    for (const file of files) {
      if (!IMAGE_TYPES[file.mimetype]) {
        throw new BadRequestException('Seules les images JPEG, PNG ou WebP sont acceptées.');
      }
    }

    for (const file of files) {
      const key = `mails/${mail.id}/${randomUUID()}.${IMAGE_TYPES[file.mimetype]}`;
      await this.storage.save(key, file.buffer, file.mimetype);
      await this.prisma.photo.create({ data: { mailId: mail.id, url: key } });
    }
    return this.find(user, id);
  }

  /** Reads a photo from the storage, after checking access rights. */
  async readPhoto(user: AuthUser, id: string, photoId: string) {
    const mail = await this.load(user, id);
    if (isConfidential(mail)) {
      throw new BadRequestException('Un document confidentiel n’expose pas de photo.');
    }
    const photo = await this.prisma.photo.findFirstOrThrow({
      where: { id: photoId, mailId: id },
    });
    return this.storage.read(photo.url);
  }

  /**
   * Arrival validation (REC-09, US-03): the mail becomes NOTIFIED,
   * its single-use QR code is created (NOT-02) and the arrival email is queued.
   * The email itself is sent by task 7.
   */
  async validate(user: AuthUser, id: string) {
    const mail = await this.load(user, id);
    if (mail.status !== 'RECEIVED') {
      throw new BadRequestException('Ce courrier a déjà été validé.');
    }
    this.audit.rememberBefore({ status: mail.status });

    const recipientEmail = mail.member?.email ?? (await this.companyEmail(mail.companyId));
    const [, , notification] = await this.prisma.$transaction([
      this.prisma.incomingMail.update({ where: { id }, data: { status: 'NOTIFIED' } }),
      this.prisma.pickupCode.create({
        // 32 random bytes: impossible to guess ("QR code" requirement).
        data: { mailId: id, token: randomBytes(32).toString('base64url') },
      }),
      this.prisma.notification.create({
        data: {
          mailId: id,
          channel: Channel.EMAIL,
          type: NotificationType.ARRIVAL,
          recipientEmail,
        },
      }),
    ]);
    // The email is sent right away, without making the screen wait (US-03: received in under a minute).
    // If it fails, the scheduled job retries every minute.
    this.notifications.sendInBackground(notification.id);
    return this.find(user, id);
  }

  private async companyEmail(companyId: string) {
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { email: true },
    });
    return company.email;
  }

  /** Correction of the received date, for managers only and logged (REC-02, RG-2). */
  async fixDate(user: AuthUser, id: string, receivedAt: Date) {
    const mail = await this.load(user, id);
    if (receivedAt.getTime() > Date.now()) {
      throw new BadRequestException('La date de réception ne peut pas être dans le futur.');
    }
    this.audit.rememberBefore({ receivedAt: mail.receivedAt });
    await this.prisma.incomingMail.update({ where: { id }, data: { receivedAt } });
    return this.find(user, id);
  }
}
