import { UnauthorizedException } from '@nestjs/common';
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
  const service = new AuthService(prisma as never, jwt as never, audit as never);
  return { service, prisma, jwt, audit };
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
