import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditAction, AuditEntity } from '../audit/decorators/audit.decorators.js';
import { IncomingMailsService, MAX_PHOTOS } from './incoming-mails.service.js';
import { CountersDto, FixDateDto, CreateMailDto, ListMailsDto } from './dto/mail.dto.js';

/** Maximum size of a photo: 8 MB. */
const MAX_PHOTO_SIZE = 8 * 1024 * 1024;

/**
 * Incoming mail (REC, US-02, US-03).
 * Every signed-in role can use it, on their own sites only.
 */
@AuditEntity('IncomingMail')
@Controller('mails')
export class IncomingMailsController {
  constructor(private readonly mails: IncomingMailsService) {}

  /** GET /api/mails?siteId=…&status=…&search=…&page=1 */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListMailsDto) {
    return this.mails.list(user, filters);
  }

  /** GET /api/mails/counters?siteId=…: number of mails per status. */
  @Get('counters')
  counters(@CurrentUser() user: AuthUser, @Query() { siteId }: CountersDto) {
    return this.mails.counters(user, siteId);
  }

  /** GET /api/mails/today?siteId=: the front desk's day (home screen of the receptionist). */
  @Get('today')
  today(@CurrentUser() user: AuthUser, @Query() { siteId }: CountersDto) {
    return this.mails.today(user, siteId);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.mails.find(user, id);
  }

  /** POST /api/mails: records the arrival (status RECEIVED). */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() data: CreateMailDto) {
    return this.mails.create(user, data);
  }

  /** POST /api/mails/:id/photos (multipart/form-data, "photos" field, 5 at most). */
  @AuditAction('PHOTOS_ADDED')
  @Post(':id/photos')
  @UseInterceptors(FilesInterceptor('photos', MAX_PHOTOS, { limits: { fileSize: MAX_PHOTO_SIZE } }))
  addPhotos(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.mails.addPhotos(user, id, files);
  }

  /** GET /api/mails/:id/photos/:photoId: the image itself. */
  @Get(':id/photos/:photoId')
  async readPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ) {
    const file = await this.mails.readPhoto(user, id, photoId);
    return new StreamableFile(file.stream, { type: file.contentType, length: file.size });
  }

  /** POST /api/mails/:id/validate: RECEIVED → NOTIFIED, creates the QR code and the arrival email. */
  @AuditAction('VALIDATION')
  @Post(':id/validate')
  @HttpCode(HttpStatus.OK)
  validate(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.mails.validate(user, id);
  }

  /** PATCH /api/mails/:id/received-at: correction by a manager (REC-02). */
  @Patch(':id/received-at')
  @Roles(Role.MANAGER, Role.SUPER_ADMIN)
  fixDate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { receivedAt }: FixDateDto,
  ) {
    return this.mails.fixDate(user, id, receivedAt);
  }
}
