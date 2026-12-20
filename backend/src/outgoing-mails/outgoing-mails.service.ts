import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { StorageService } from '../storage/storage.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { checkSiteAccess, filterBySites } from '../common/site-access/site-access.js';
import { toPrisma } from '../common/pagination/pagination.js';
import { dayPrefix, nextNumber } from '../incoming-mails/numbering.js';
import { OutgoingMailEntity } from './entities/outgoing-mail.entity.js';
import type {
  CreateOutgoingMailDto,
  FileKind,
  ListOutgoingMailsDto,
  SendOutgoingMailDto,
} from './dto/outgoing-mail.dto.js';

/** Accepted attachments: a photo or a PDF (scan of the document, proof of deposit). */
const FILE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const WITH_LINKS = {
  company: { select: { id: true, companyName: true } },
  carrier: { select: { id: true, name: true, trackingUrl: true } },
  registeredBy: { select: { id: true, firstName: true, lastName: true } },
} as const satisfies Prisma.OutgoingMailInclude;

type OutgoingWithLinks = Prisma.OutgoingMailGetPayload<{ include: typeof WITH_LINKS }>;

/** The storage paths stay on the server: the API only says whether each file exists. */
function toResponse({ company, carrier, registeredBy, ...outgoing }: OutgoingWithLinks) {
  const { scanUrl, depositProofUrl, ...entity } = new OutgoingMailEntity(outgoing);
  return {
    ...entity,
    hasScan: scanUrl !== null,
    hasDepositProof: depositProofUrl !== null,
    company,
    carrier,
    registeredBy,
  };
}

/** Outgoing mail: items companies send from the front desk (SOR-01 to SOR-03). */
@Injectable()
export class OutgoingMailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  async list(user: AuthUser, filters: ListOutgoingMailsDto) {
    const { page, size, skip, take } = toPrisma(filters);
    if (filters.siteId) checkSiteAccess(user, filters.siteId);
    const search = filters.search?.trim();
    const where: Prisma.OutgoingMailWhereInput = {
      ...filterBySites(user),
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(search
        ? {
            OR: [
              { internalNumber: { contains: search, mode: 'insensitive' } },
              { recipient: { contains: search, mode: 'insensitive' } },
              { trackingNumber: { contains: search, mode: 'insensitive' } },
              { company: { companyName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total, byStatus] = await Promise.all([
      this.prisma.outgoingMail.findMany({
        where,
        include: WITH_LINKS,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.outgoingMail.count({ where }),
      this.prisma.outgoingMail.groupBy({
        by: ['status'],
        where: { ...where, status: undefined },
        _count: { _all: true },
      }),
    ]);
    const counters = { PREPARED: 0, SENT: 0, DELIVERED: 0 };
    for (const group of byStatus) counters[group.status] = group._count._all;
    return { elements: rows.map(toResponse), total, page, size, counters };
  }

  async find(user: AuthUser, id: string) {
    return toResponse(await this.load(user, id));
  }

  private async load(user: AuthUser, id: string) {
    const outgoing = await this.prisma.outgoingMail.findUniqueOrThrow({
      where: { id },
      include: WITH_LINKS,
    });
    checkSiteAccess(user, outgoing.siteId);
    return outgoing;
  }

  /** Records the item (status PREPARED) with a number SITE-S-YYYYMMDD-NNNN. */
  async create(user: AuthUser, data: CreateOutgoingMailDto) {
    checkSiteAccess(user, data.siteId);
    const company = await this.prisma.company.findUnique({ where: { id: data.companyId } });
    if (!company || !company.active || company.siteId !== data.siteId) {
      throw new BadRequestException('Cette société n’est pas cliente de ce site.');
    }
    if (data.carrierId) {
      const carrier = await this.prisma.carrier.findUnique({ where: { id: data.carrierId } });
      if (!carrier?.active) throw new BadRequestException('Ce transporteur n’est pas actif.');
    }

    const site = await this.prisma.site.findUniqueOrThrow({ where: { id: data.siteId } });
    const prefix = dayPrefix(`${site.code}-S`, new Date());

    // Same protection as incoming mail: two simultaneous records never get the same number.
    for (let attempt = 1; attempt <= 5; attempt++) {
      const last = await this.prisma.outgoingMail.findFirst({
        where: { internalNumber: { startsWith: prefix } },
        orderBy: { internalNumber: 'desc' },
        select: { internalNumber: true },
      });
      try {
        const outgoing = await this.prisma.outgoingMail.create({
          data: {
            internalNumber: nextNumber(prefix, last?.internalNumber ?? null),
            siteId: data.siteId,
            companyId: data.companyId,
            recipient: data.recipient.trim(),
            address: data.address.trim(),
            carrierId: data.carrierId ?? null,
            trackingNumber: data.trackingNumber?.trim() || null,
            driverPhone: data.driverPhone?.trim() || null,
            registeredById: user.id,
          },
          include: WITH_LINKS,
        });
        return toResponse(outgoing);
      } catch (error) {
        const duplicate =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!duplicate || attempt === 5) throw error;
      }
    }
    throw new Error('Unreachable');
  }

  /** Adds the scan of the document and / or the proof of deposit (SOR-03). */
  async addFiles(
    user: AuthUser,
    id: string,
    files: { scan?: Express.Multer.File[]; proof?: Express.Multer.File[] },
  ) {
    const outgoing = await this.load(user, id);
    const scan = files?.scan?.[0];
    const proof = files?.proof?.[0];
    if (!scan && !proof) {
      throw new BadRequestException('Aucun fichier reçu.');
    }
    for (const file of [scan, proof]) {
      if (file && !FILE_TYPES[file.mimetype]) {
        throw new BadRequestException(
          'Seuls les PDF et les images JPEG, PNG ou WebP sont acceptés.',
        );
      }
    }

    const data: Prisma.OutgoingMailUpdateInput = {};
    if (scan) data.scanUrl = await this.save(outgoing.id, 'scan', scan);
    if (proof) data.depositProofUrl = await this.save(outgoing.id, 'proof', proof);
    const updated = await this.prisma.outgoingMail.update({
      where: { id },
      data,
      include: WITH_LINKS,
    });
    return toResponse(updated);
  }

  private async save(id: string, kind: FileKind, file: Express.Multer.File) {
    const key = `outgoing/${id}/${kind}-${randomUUID()}.${FILE_TYPES[file.mimetype]}`;
    await this.storage.save(key, file.buffer, file.mimetype);
    return key;
  }

  async readFile(user: AuthUser, id: string, kind: FileKind) {
    const outgoing = await this.load(user, id);
    const key = kind === 'scan' ? outgoing.scanUrl : outgoing.depositProofUrl;
    if (!key) {
      throw new NotFoundException(
        kind === 'scan' ? 'Aucun scan pour cet envoi.' : 'Aucune preuve de dépôt pour cet envoi.',
      );
    }
    return this.storage.read(key);
  }

  /** PREPARED → SENT: the item has been handed to the carrier (SOR-02). */
  async send(user: AuthUser, id: string, data: SendOutgoingMailDto) {
    const outgoing = await this.load(user, id);
    if (outgoing.status !== 'PREPARED') {
      throw new BadRequestException('Cet envoi est déjà parti.');
    }
    this.audit.rememberBefore({ status: outgoing.status });
    const updated = await this.prisma.outgoingMail.update({
      where: { id },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        ...(data.trackingNumber?.trim() ? { trackingNumber: data.trackingNumber.trim() } : {}),
      },
      include: WITH_LINKS,
    });
    return toResponse(updated);
  }

  /** SENT → DELIVERED: delivery confirmed (tracking page, acknowledgement of receipt…). */
  async deliver(user: AuthUser, id: string) {
    const outgoing = await this.load(user, id);
    if (outgoing.status !== 'SENT') {
      throw new BadRequestException(
        outgoing.status === 'PREPARED'
          ? 'Cet envoi n’est pas encore parti.'
          : 'Cet envoi est déjà livré.',
      );
    }
    this.audit.rememberBefore({ status: outgoing.status });
    const updated = await this.prisma.outgoingMail.update({
      where: { id },
      data: { status: 'DELIVERED', deliveredAt: new Date() },
      include: WITH_LINKS,
    });
    return toResponse(updated);
  }
}
