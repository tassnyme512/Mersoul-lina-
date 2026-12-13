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
import { AuditEntite } from '../audit/decorators/audit.decorators.js';
import { TransporteursService } from './transporteurs.service.js';
import {
  CreerTransporteurDto,
  ListerTransporteursDto,
  ModifierTransporteurDto,
} from './dto/transporteur.dto.js';

/**
 * Transporteurs (ADM-01), communs à tous les sites.
 * Lecture : tout utilisateur connecté. Écriture : super administrateur.
 */
@AuditEntite('Transporteur')
@Controller('transporteurs')
export class TransporteursController {
  constructor(private readonly transporteurs: TransporteursService) {}

  @Get()
  lister(@Query() filtres: ListerTransporteursDto) {
    return this.transporteurs.lister(filtres);
  }

  @Get(':id')
  trouver(@Param('id', ParseUUIDPipe) id: string) {
    return this.transporteurs.trouver(id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  creer(@Body() donnees: CreerTransporteurDto) {
    return this.transporteurs.creer(donnees);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  modifier(@Param('id', ParseUUIDPipe) id: string, @Body() donnees: ModifierTransporteurDto) {
    return this.transporteurs.modifier(id, donnees);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  desactiver(@Param('id', ParseUUIDPipe) id: string) {
    return this.transporteurs.desactiver(id);
  }
}
