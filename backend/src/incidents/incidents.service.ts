import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { StorageService } from '../storage/storage.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { checkSiteAccess, filterBySites } from '../common/site-access/site-access.js';
import { toPrisma } from '../common/pagination/pagination.js';
import { IMAGE_TYPES } from '../incoming-mails/incoming-mails.service.js';
import { IncidentEntity } from './entities/incident.entity.js';
import type {
  CreateIncidentDto,
  ListIncidentsDto,
  ResolveIncidentDto,
} from './dto/incident.dto.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** What the API returns for an incident: the incident, its mail and who declared / closed it. */
const WITH_LINKS = {
  mail: {
    select: {
      id: true,
      internalNumber: true,
      siteId: true,
      type: true,
      company: { select: { id: true, companyName: true } },
    },
  },
  declaredBy: { select: { id: true, firstName: true, lastName: true } },
  resolvedBy: { select: { id: true, firstName: true, lastName: true } },
} as const satisfies Prisma.IncidentInclude;

type IncidentWithLinks = Prisma.IncidentGetPayload<{ include: typeof WITH_LINKS }>;

/** The storage path of the photo stays on the server: the API only says whether there is one. */
function toResponse({ mail, declaredBy, resolvedBy, ...incident }: IncidentWithLinks) {
  const { photoKey, ...entity } = new IncidentEntity(incident);
  return {
    ...entity,
    // The site of the incident is the site of its mail (also read by the audit log).
    siteId: mail.siteId,
    hasPhoto: photoKey !== null,
    mail,
    declaredBy,
    resolvedBy,
  };
}

/** Incidents on a mail: damaged, lost, wrong recipient… (ADM-03). */
@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  async list(user: AuthUser, filters: ListIncidentsDto) {
    const { page, size, skip, take } = toPrisma(filters);
    if (filters.siteId) checkSiteAccess(user, filters.siteId);
    const where: Prisma.IncidentWhereInput = {
      mail: { ...filterBySites(user), ...(filters.siteId ? { siteId: filters.siteId } : {}) },
      ...(filters.status ? { status: filters.status } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.incident.findMany({
        where,
        include: WITH_LINKS,
        orderBy: { declaredAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.incident.count({ where }),
    ]);
    return { elements: rows.map(toResponse), total, page, size };
  }

  /**
   * Incident rate over 30 days (DASH-05): incidents declared / mails received,
   * and the number of incidents still open.
   */
  async summary(user: AuthUser, siteId?: string) {
    if (siteId) checkSiteAccess(user, siteId);
    const sites = { ...filterBySites(user), ...(siteId ? { siteId } : {}) };
    const since = new Date(Date.now() - 30 * DAY_MS);
    const [incidents30, received30, open] = await Promise.all([
      this.prisma.incident.count({ where: { mail: sites, declaredAt: { gte: since } } }),
      this.prisma.incomingMail.count({ where: { ...sites, receivedAt: { gte: since } } }),
      this.prisma.incident.count({ where: { mail: sites, status: 'OPEN' } }),
    ]);
    return {
      incidents30,
      received30,
      rate: received30 ? Math.round((incidents30 / received30) * 1000) / 10 : null,
      open,
    };
  }

  async find(user: AuthUser, id: string) {
    const incident = await this.prisma.incident.findUniqueOrThrow({
      where: { id },
      include: WITH_LINKS,
    });
    checkSiteAccess(user, incident.mail.siteId);
    return toResponse(incident);
  }

  /** Declares an incident on a mail of one of the user's sites. */
  async create(user: AuthUser, data: CreateIncidentDto) {
    const number = data.mailNumber.trim().toUpperCase();
    const mail = await this.prisma.incomingMail.findUnique({
      where: { internalNumber: number },
      select: { id: true, siteId: true },
    });
    if (!mail) {
      throw new NotFoundException(`Aucun courrier ne porte le numéro ${number}.`);
    }
    checkSiteAccess(user, mail.siteId);

    const incident = await this.prisma.incident.create({
      data: {
        mailId: mail.id,
        type: data.type,
        description: data.description.trim(),
        declaredById: user.id,
      },
      include: WITH_LINKS,
    });
    return toResponse(incident);
  }

  /** Adds (or replaces) the photo of the incident. */
  async addPhoto(user: AuthUser, id: string, file: Express.Multer.File | undefined) {
    const incident = await this.find(user, id);
    if (!file) {
      throw new BadRequestException('Aucune photo reçue.');
    }
    const extension = IMAGE_TYPES[file.mimetype];
    if (!extension) {
      throw new BadRequestException('Seules les images JPEG, PNG ou WebP sont acceptées.');
    }
    if (incident.mail.type === 'DOCUMENT_CONFIDENTIAL') {
      throw new BadRequestException('Un document confidentiel ne doit pas être photographié.');
    }
    const key = `incidents/${id}/${randomUUID()}.${extension}`;
    await this.storage.save(key, file.buffer, file.mimetype);
    const updated = await this.prisma.incident.update({
      where: { id },
      data: { photoKey: key },
      include: WITH_LINKS,
    });
    return toResponse(updated);
  }

  async readPhoto(user: AuthUser, id: string) {
    await this.find(user, id);
    const incident = await this.prisma.incident.findUniqueOrThrow({ where: { id } });
    if (!incident.photoKey) {
      throw new NotFoundException('Cet incident n’a pas de photo.');
    }
    return this.storage.read(incident.photoKey);
  }

  /** Closes the incident, with what was done (manager or super administrator). */
  async resolve(user: AuthUser, id: string, data: ResolveIncidentDto) {
    const incident = await this.find(user, id);
    if (incident.status === 'RESOLVED') {
      throw new BadRequestException('Cet incident est déjà résolu.');
    }
    this.audit.rememberBefore({ status: incident.status });
    const updated = await this.prisma.incident.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolution: data.resolution.trim(),
        resolvedAt: new Date(),
        resolvedById: user.id,
      },
      include: WITH_LINKS,
    });
    return toResponse(updated);
  }
}
