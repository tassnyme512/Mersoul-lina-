import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';

const PASSWORD = 'Secret@123';
const HASH = bcrypt.hashSync(PASSWORD, 4);

function dbUser(changes: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    lastName: 'Ayari',
    firstName: 'Rania',
    email: 'accueil.tunis@startupvillage.tn',
    password: HASH,
    role: 'RECEPTIONIST',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    sites: [{ id: 's1', code: 'TUN', name: 'Startup Village Tunis' }],
    ...changes,
  };
}

function createService(user: unknown) {
  const prisma = { user: { findUnique: vi.fn().mockResolvedValue(user) } };
  const jwt = { signAsync: vi.fn().mockResolvedValue('jeton-de-test') };
  const audit = { save: vi.fn().mockResolvedValue(undefined) };
  const mail = { send: vi.fn().mockResolvedValue(undefined) };
  const config = {
    get: vi.fn((_key: string, fallback?: unknown) => fallback),
    getOrThrow: () => 'secret-test',
  };
  const service = new AuthService(
    prisma as never,
    jwt as never,
    audit as never,
    mail as never,
    config as never,
  );
  return { service, prisma, jwt, audit, mail };
}

describe('AuthService.login', () => {
  it('returns a token and the profile without the password when the credentials are correct', async () => {
    const { service, audit } = createService(dbUser());

    const result = await service.login(
      { email: 'Accueil.Tunis@startupvillage.tn ', password: PASSWORD },
      '127.0.0.1',
    );

    expect(result.accessToken).toBe('jeton-de-test');
    expect(result.user.email).toBe('accueil.tunis@startupvillage.tn');
    expect(result.user.sites).toHaveLength(1);
    expect(result.user).not.toHaveProperty('password');
    expect(audit.save).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGIN' }));
  });

  it('rejects a wrong password and records the failure', async () => {
    const { service, audit } = createService(dbUser());

    await expect(
      service.login({ email: 'accueil.tunis@startupvillage.tn', password: 'faux' }, null),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(audit.save).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGIN_FAILED' }));
  });

  it('rejects an unknown email with the same message', async () => {
    const { service } = createService(null);

    await expect(
      service.login({ email: 'inconnu@startupvillage.tn', password: PASSWORD }, null),
    ).rejects.toThrow('Email ou mot de passe incorrect.');
  });

  it('rejects a deactivated account', async () => {
    const { service } = createService(dbUser({ active: false }));

    await expect(
      service.login({ email: 'accueil.tunis@startupvillage.tn', password: PASSWORD }, null),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

/** Service with a real JwtService, to test reset links end to end. */
function createResetService(user: ReturnType<typeof dbUser>) {
  const inDb = { ...user };
  const prisma = {
    user: {
      findUnique: vi.fn().mockImplementation(() => Promise.resolve({ ...inDb })),
      update: vi.fn().mockImplementation(({ data }: { data: { password: string } }) => {
        inDb.password = data.password;
        return Promise.resolve(inDb);
      }),
    },
  };
  const audit = { save: vi.fn().mockResolvedValue(undefined) };
  const mail = { send: vi.fn().mockResolvedValue(undefined) };
  const config = {
    get: vi.fn((_key: string, fallback?: unknown) => fallback),
    getOrThrow: () => 'secret-test',
  };
  const service = new AuthService(
    prisma as never,
    new JwtService({ secret: 'secret-test' }),
    audit as never,
    mail as never,
    config as never,
  );
  return { service, prisma, mail, inDb };
}

/** Extracts the token from the link in the sent email. */
function linkToken(mail: { send: ReturnType<typeof vi.fn> }): string {
  const text: string = mail.send.mock.calls[0][0].text;
  return decodeURIComponent(/token=([^\s]+)/.exec(text)![1]);
}

describe('AuthService: forgot password', () => {
  it('sends nothing for an unknown email, without an error', async () => {
    const { service, mail } = createService(null);
    await expect(service.requestReset('inconnu@x.tn', null)).resolves.toBeUndefined();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('the received link changes the password only once', async () => {
    const { service, mail, inDb } = createResetService(dbUser());
    await service.requestReset('accueil.tunis@startupvillage.tn', null);
    expect(mail.send).toHaveBeenCalledOnce();
    const token = linkToken(mail);

    await service.reset(token, 'Nouveau2026', null);
    expect(bcrypt.compareSync('Nouveau2026', inDb.password)).toBe(true);

    // The password has changed: the same link no longer works.
    await expect(service.reset(token, 'Encore2026', null)).rejects.toThrow(BadRequestException);
  });

  it('rejects a session token (it is not meant for this)', async () => {
    const { service } = createResetService(dbUser());
    const sessionToken = await new JwtService({ secret: 'secret-test' }).signAsync({ sub: 'u1' });
    await expect(service.reset(sessionToken, 'Nouveau2026', null)).rejects.toThrow(
      BadRequestException,
    );
  });
});
