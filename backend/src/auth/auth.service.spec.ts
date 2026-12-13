import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';

const MOT_DE_PASSE = 'Secret@123';
const EMPREINTE = bcrypt.hashSync(MOT_DE_PASSE, 4);

function utilisateurEnBase(modifs: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    nom: 'Ayari',
    prenom: 'Rania',
    email: 'accueil.tunis@startupvillage.tn',
    motDePasse: EMPREINTE,
    role: 'RECEPTIONNISTE',
    actif: true,
    creeLe: new Date(),
    modifieLe: new Date(),
    sites: [{ id: 's1', code: 'TUN', nom: 'Startup Village Tunis' }],
    ...modifs,
  };
}

function creerService(utilisateur: unknown) {
  const prisma = { utilisateur: { findUnique: vi.fn().mockResolvedValue(utilisateur) } };
  const jwt = { signAsync: vi.fn().mockResolvedValue('jeton-de-test') };
  const audit = { enregistrer: vi.fn().mockResolvedValue(undefined) };
  const mail = { envoyer: vi.fn().mockResolvedValue(undefined) };
  const config = {
    get: vi.fn((_cle: string, defaut?: unknown) => defaut),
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

describe('AuthService.connexion', () => {
  it('renvoie un jeton et le profil sans mot de passe quand les identifiants sont bons', async () => {
    const { service, audit } = creerService(utilisateurEnBase());

    const resultat = await service.connexion(
      { email: 'Accueil.Tunis@startupvillage.tn ', motDePasse: MOT_DE_PASSE },
      '127.0.0.1',
    );

    expect(resultat.accessToken).toBe('jeton-de-test');
    expect(resultat.utilisateur.email).toBe('accueil.tunis@startupvillage.tn');
    expect(resultat.utilisateur.sites).toHaveLength(1);
    expect(resultat.utilisateur).not.toHaveProperty('motDePasse');
    expect(audit.enregistrer).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CONNEXION' }),
    );
  });

  it('refuse un mauvais mot de passe et enregistre l’échec', async () => {
    const { service, audit } = creerService(utilisateurEnBase());

    await expect(
      service.connexion({ email: 'accueil.tunis@startupvillage.tn', motDePasse: 'faux' }, null),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(audit.enregistrer).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ECHEC_CONNEXION' }),
    );
  });

  it('refuse un email inconnu avec le même message', async () => {
    const { service } = creerService(null);

    await expect(
      service.connexion({ email: 'inconnu@startupvillage.tn', motDePasse: MOT_DE_PASSE }, null),
    ).rejects.toThrow('Email ou mot de passe incorrect.');
  });

  it('refuse un compte désactivé', async () => {
    const { service } = creerService(utilisateurEnBase({ actif: false }));

    await expect(
      service.connexion(
        { email: 'accueil.tunis@startupvillage.tn', motDePasse: MOT_DE_PASSE },
        null,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

/** Service avec un vrai JwtService, pour tester les liens de réinitialisation de bout en bout. */
function creerServiceReinitialisation(utilisateur: ReturnType<typeof utilisateurEnBase>) {
  const enBase = { ...utilisateur };
  const prisma = {
    utilisateur: {
      findUnique: vi.fn().mockImplementation(() => Promise.resolve({ ...enBase })),
      update: vi.fn().mockImplementation(({ data }: { data: { motDePasse: string } }) => {
        enBase.motDePasse = data.motDePasse;
        return Promise.resolve(enBase);
      }),
    },
  };
  const audit = { enregistrer: vi.fn().mockResolvedValue(undefined) };
  const mail = { envoyer: vi.fn().mockResolvedValue(undefined) };
  const config = {
    get: vi.fn((_cle: string, defaut?: unknown) => defaut),
    getOrThrow: () => 'secret-test',
  };
  const service = new AuthService(
    prisma as never,
    new JwtService({ secret: 'secret-test' }),
    audit as never,
    mail as never,
    config as never,
  );
  return { service, prisma, mail, enBase };
}

/** Récupère le jeton dans le lien de l'email envoyé. */
function jetonDuLien(mail: { envoyer: ReturnType<typeof vi.fn> }): string {
  const texte: string = mail.envoyer.mock.calls[0][0].texte;
  return decodeURIComponent(/jeton=([^\s]+)/.exec(texte)![1]);
}

describe('AuthService : mot de passe oublié', () => {
  it("n'envoie rien pour un email inconnu, sans erreur", async () => {
    const { service, mail } = creerService(null);
    await expect(service.demanderReinitialisation('inconnu@x.tn', null)).resolves.toBeUndefined();
    expect(mail.envoyer).not.toHaveBeenCalled();
  });

  it('le lien reçu permet de changer le mot de passe une seule fois', async () => {
    const { service, mail, enBase } = creerServiceReinitialisation(utilisateurEnBase());
    await service.demanderReinitialisation('accueil.tunis@startupvillage.tn', null);
    expect(mail.envoyer).toHaveBeenCalledOnce();
    const jeton = jetonDuLien(mail);

    await service.reinitialiser(jeton, 'Nouveau2026', null);
    expect(bcrypt.compareSync('Nouveau2026', enBase.motDePasse)).toBe(true);

    // Le mot de passe a changé : le même lien ne marche plus.
    await expect(service.reinitialiser(jeton, 'Encore2026', null)).rejects.toThrow(
      BadRequestException,
    );
  });

  it("refuse un jeton de session (il n'est pas fait pour ça)", async () => {
    const { service } = creerServiceReinitialisation(utilisateurEnBase());
    const jetonSession = await new JwtService({ secret: 'secret-test' }).signAsync({ sub: 'u1' });
    await expect(service.reinitialiser(jetonSession, 'Nouveau2026', null)).rejects.toThrow(
      BadRequestException,
    );
  });
});
