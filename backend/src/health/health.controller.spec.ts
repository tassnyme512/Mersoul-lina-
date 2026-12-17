import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

async function createController(queryRaw: () => Promise<unknown>) {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: PrismaService, useValue: { $queryRaw: queryRaw } }],
  }).compile();
  return moduleRef.get(HealthController);
}

describe('HealthController', () => {
  it('reports database ok when the database answers', async () => {
    const controller = await createController(vi.fn().mockResolvedValue([{ '?column?': 1 }]));
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('ok');
  });

  it('reports database error when the database does not answer', async () => {
    const controller = await createController(
      vi.fn().mockRejectedValue(new Error('connection refused')),
    );
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('error');
  });
});
