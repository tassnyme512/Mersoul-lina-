import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditEntity } from '../audit/decorators/audit.decorators.js';
import { PickupsService } from './pickups.service.js';
import { RecordPickupDto, ListToHandOverDto } from './dto/pickup.dto.js';

/**
 * Counter pickup (RET, US-05 to US-07).
 * Viewing: every role, on their sites. Handover: receptionists only.
 */
@AuditEntity('Pickup')
@Controller('pickups')
export class PickupsController {
  constructor(private readonly pickups: PickupsService) {}

  /** GET /api/pickups/to-hand-over?siteId=&companyId=&search=: mail waiting for pickup. */
  @Get('to-hand-over')
  toHandOver(@CurrentUser() user: AuthUser, @Query() filters: ListToHandOverDto) {
    return this.pickups.toHandOver(user, filters);
  }

  /** GET /api/pickups/code/:code: mail matching the scanned QR code (409 if already used). */
  @Get('code/:code')
  byCode(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.pickups.byCode(user, code);
  }

  /** GET /api/pickups/number/:number: same thing, with the internal number (TUN-20261213-0001). */
  @Get('number/:number')
  byNumber(@CurrentUser() user: AuthUser, @Param('number') number: string) {
    return this.pickups.byNumber(user, number);
  }

  /** POST /api/pickups: records the handover (signature, ID document, server timestamp, IP, agent). */
  @Roles(Role.RECEPTIONIST)
  @Post()
  save(@CurrentUser() user: AuthUser, @Body() data: RecordPickupDto, @Ip() ipAddress: string) {
    return this.pickups.save(user, data, ipAddress);
  }

  /** GET /api/retraits/:id : preuve de retrait. */
  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.pickups.find(user, id);
  }

  /** GET /api/pickups/:id/signature: the signature image. */
  @Get(':id/signature')
  async signature(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const file = await this.pickups.readSignature(user, id);
    return new StreamableFile(file.stream, { type: file.contentType, length: file.size });
  }
}
