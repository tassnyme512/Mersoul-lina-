import { Controller, Get } from '@nestjs/common';
import { StatutCourrier } from '../common/enums/index.js';

/** Point de contrôle : vérifie que l'API répond et que les énumérations sont chargées. */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'mersoullina-api',
      statuts: Object.keys(StatutCourrier).length,
      timestamp: new Date().toISOString(),
    };
  }
}
