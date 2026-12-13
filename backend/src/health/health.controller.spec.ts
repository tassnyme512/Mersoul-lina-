import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

async function creerController(queryRaw: () => Promise<unknown>) {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: PrismaService, useValue: { $queryRaw: queryRaw } }],
  }).compile();
  return moduleRef.get(HealthController);
}

describe('HealthController', () => {
  it('indique database ok quand la base répond', async () => {
    const controller = await creerController(vi.fn().mockResolvedValue([{ '?column?': 1 }]));
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('ok');
  });

  it('indique database erreur quand la base ne répond pas', async () => {
    const controller = await creerController(
      vi.fn().mockRejectedValue(new Error('connexion refusée')),
    );
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('erreur');
  });
});
