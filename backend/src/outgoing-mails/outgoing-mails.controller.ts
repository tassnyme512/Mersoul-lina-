import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditAction, AuditEntity } from '../audit/decorators/audit.decorators.js';
import { OutgoingMailsService } from './outgoing-mails.service.js';
import {
  CreateOutgoingMailDto,
  ListOutgoingMailsDto,
  SendOutgoingMailDto,
  type FileKind,
} from './dto/outgoing-mail.dto.js';

/** Allowed values of :kind in the file route. */
const FILE_KIND_VALUES = { scan: 'scan', proof: 'proof' } as const;

/** Maximum size of an attachment: 10 MB. */
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Outgoing mail (SOR-01 to SOR-03). Every role can view it on its sites;
 * the front desk (and the super administrator) records and follows the items.
 */
@AuditEntity('OutgoingMail')
@Controller('outgoing-mails')
export class OutgoingMailsController {
  constructor(private readonly outgoing: OutgoingMailsService) {}

  /** GET /api/outgoing-mails?siteId=&status=&search=&page=1, with the counters per status. */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListOutgoingMailsDto) {
    return this.outgoing.list(user, filters);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.outgoing.find(user, id);
  }

  /** POST /api/outgoing-mails: records the item (status PREPARED). */
  @Roles(Role.RECEPTIONIST, Role.SUPER_ADMIN)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() data: CreateOutgoingMailDto) {
    return this.outgoing.create(user, data);
  }

  /** POST /api/outgoing-mails/:id/files (multipart: "scan" and / or "proof" field). */
  @AuditAction('FILES_ADDED')
  @Roles(Role.RECEPTIONIST, Role.SUPER_ADMIN)
  @Post(':id/files')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'scan', maxCount: 1 },
        { name: 'proof', maxCount: 1 },
      ],
      { limits: { fileSize: MAX_FILE_SIZE } },
    ),
  )
  addFiles(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: { scan?: Express.Multer.File[]; proof?: Express.Multer.File[] },
  ) {
    return this.outgoing.addFiles(user, id, files);
  }

  /** GET /api/outgoing-mails/:id/files/scan or /files/proof: the file itself. */
  @Get(':id/files/:kind')
  async readFile(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind', new ParseEnumPipe(FILE_KIND_VALUES)) kind: FileKind,
  ) {
    const file = await this.outgoing.readFile(user, id, kind);
    return new StreamableFile(file.stream, { type: file.contentType, length: file.size });
  }

  /** POST /api/outgoing-mails/:id/send { trackingNumber? }: PREPARED → SENT. */
  @AuditAction('SENT')
  @Roles(Role.RECEPTIONIST, Role.SUPER_ADMIN)
  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: SendOutgoingMailDto,
  ) {
    return this.outgoing.send(user, id, data);
  }

  /** POST /api/outgoing-mails/:id/deliver: SENT → DELIVERED. */
  @AuditAction('DELIVERED')
  @Roles(Role.RECEPTIONIST, Role.SUPER_ADMIN)
  @Post(':id/deliver')
  @HttpCode(HttpStatus.OK)
  deliver(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.outgoing.deliver(user, id);
  }
}
