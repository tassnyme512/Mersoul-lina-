import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditAction, AuditEntity } from '../audit/decorators/audit.decorators.js';
import { IncidentsService } from './incidents.service.js';
import {
  CreateIncidentDto,
  IncidentSummaryDto,
  ListIncidentsDto,
  ResolveIncidentDto,
} from './dto/incident.dto.js';

/** Maximum size of a photo: 8 MB. */
const MAX_PHOTO_SIZE = 8 * 1024 * 1024;

/**
 * Incidents (ADM-03). Every role declares them on its own sites;
 * only a manager or the super administrator closes them.
 */
@AuditEntity('Incident')
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  /** GET /api/incidents?siteId=&status=OPEN&page=1: newest first. */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListIncidentsDto) {
    return this.incidents.list(user, filters);
  }

  /** GET /api/incidents/summary?siteId=: incident rate over 30 days and open incidents. */
  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query() filters: IncidentSummaryDto) {
    return this.incidents.summary(user, filters.siteId);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.incidents.find(user, id);
  }

  /** POST /api/incidents { mailNumber, type, description } */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() data: CreateIncidentDto) {
    return this.incidents.create(user, data);
  }

  /** POST /api/incidents/:id/photo (multipart/form-data, "photo" field). */
  @AuditAction('PHOTOS_ADDED')
  @Post(':id/photo')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: MAX_PHOTO_SIZE } }))
  addPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.incidents.addPhoto(user, id, file);
  }

  /** GET /api/incidents/:id/photo: the image itself. */
  @Get(':id/photo')
  async readPhoto(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const file = await this.incidents.readPhoto(user, id);
    return new StreamableFile(file.stream, { type: file.contentType, length: file.size });
  }

  /** POST /api/incidents/:id/resolve { resolution } (manager or super administrator). */
  @AuditAction('INCIDENT_RESOLVED')
  @Roles(Role.MANAGER, Role.SUPER_ADMIN)
  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  resolve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ResolveIncidentDto,
  ) {
    return this.incidents.resolve(user, id, data);
  }
}
