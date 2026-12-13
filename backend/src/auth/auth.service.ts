import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UtilisateurEntity } from '../utilisateurs/entities/utilisateur.entity.js';
import type { ConnexionDto } from './dto/connexion.dto.js';
import type { ContenuJeton, UtilisateurConnecte } from './types/utilisateur-connecte.js';

/** Message unique pour tous les échecs : on ne révèle pas si l'email existe. */
const MESSAGE_ECHEC = 'Email ou mot de passe incorrect.';

/**
 * Empreinte factice comparée quand l'email n'existe pas, pour que la réponse
 * prenne le même temps dans tous les cas (on ne peut pas deviner les emails existants).
 */
const EMPREINTE_FACTICE = bcrypt.hashSync('mot-de-passe-factice', 10);

const SITES_RESUMES = { select: { id: true, code: true, nom: true } } as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Connexion par email et mot de passe (US-01).
   * Renvoie un jeton à envoyer ensuite dans l'en-tête : Authorization: Bearer <jeton>.
   */
  async connexion(donnees: ConnexionDto, adresseIP: string | null) {
    const email = donnees.email.trim().toLowerCase();
    const utilisateur = await this.prisma.utilisateur.findUnique({
      where: { email },
      include: { sites: SITES_RESUMES },
    });

    const motDePasseCorrect = await bcrypt.compare(
      donnees.motDePasse,
      utilisateur?.motDePasse ?? EMPREINTE_FACTICE,
    );

    if (!utilisateur || !utilisateur.actif || !motDePasseCorrect) {
      await this.audit.enregistrer({
        action: 'ECHEC_CONNEXION',
        entite: 'Utilisateur',
        entiteId: utilisateur?.id ?? null,
        valeursApres: { email },
        adresseIP,
      });
      throw new UnauthorizedException(MESSAGE_ECHEC);
    }

    const contenu: ContenuJeton = { sub: utilisateur.id };
    const accessToken = await this.jwt.signAsync(contenu);

    await this.audit.enregistrer({
      action: 'CONNEXION',
      entite: 'Utilisateur',
      entiteId: utilisateur.id,
      utilisateurId: utilisateur.id,
      adresseIP,
    });

    const { motDePasse: _motDePasse, sites, ...profil } = utilisateur;
    return {
      accessToken,
      utilisateur: { ...new UtilisateurEntity(profil), sites },
    };
  }

  /** Profil de l'utilisateur connecté, avec ses sites (GET /api/auth/moi). */
  async profil(utilisateurId: string) {
    const utilisateur = await this.prisma.utilisateur.findUniqueOrThrow({
      where: { id: utilisateurId },
      include: { sites: SITES_RESUMES },
    });
    const { motDePasse: _motDePasse, sites, ...profil } = utilisateur;
    return { ...new UtilisateurEntity(profil), sites };
  }

  /**
   * Relit l'utilisateur en base à chaque requête : un compte désactivé ou retiré d'un site
   * perd ses droits immédiatement, sans attendre l'expiration de son jeton.
   * Renvoie null si le compte n'existe plus ou est désactivé.
   */
  async chargerUtilisateurConnecte(utilisateurId: string): Promise<UtilisateurConnecte | null> {
    const utilisateur = await this.prisma.utilisateur.findUnique({
      where: { id: utilisateurId },
      include: { sites: { select: { id: true } } },
    });
    if (!utilisateur || !utilisateur.actif) {
      return null;
    }
    return {
      id: utilisateur.id,
      email: utilisateur.email,
      nom: utilisateur.nom,
      prenom: utilisateur.prenom,
      role: utilisateur.role,
      siteIds: utilisateur.sites.map((site) => site.id),
    };
  }
}
