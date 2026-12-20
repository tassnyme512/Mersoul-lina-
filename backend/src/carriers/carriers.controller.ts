import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AuditEntity } from '../audit/decorators/audit.decorators.js';
import { CarriersService } from './carriers.service.js';
import { CreateCarrierDto, ListCarriersDto, UpdateCarrierDto } from './dto/carrier.dto.js';

/**
 * Carriers (ADM-01), shared by every site.
 * Read: any signed-in user. Write: super administrator; adding one is also open to the managers
 * and the front desk, so a new carrier can be added while recording a mail.
 */
@AuditEntity('Carrier')
@Controller('carriers')
export class CarriersController {
  constructor(private readonly carriers: CarriersService) {}

  @Get()
  list(@Query() filters: ListCarriersDto) {
    return this.carriers.list(filters);
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string) {
    return this.carriers.find(id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.MANAGER, Role.RECEPTIONIST)
  create(@Body() data: CreateCarrierDto) {
    return this.carriers.create(data);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() data: UpdateCarrierDto) {
    return this.carriers.update(id, data);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.carriers.deactivate(id);
  }
}
