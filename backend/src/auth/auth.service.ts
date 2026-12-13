import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UtilisateurEntity } from '../utilisateurs/entities/utilisateur.entity.js';
import { MailService } from '../mail/mail.service.js';
import { emailReinitialisation } from '../notifications/modeles-email.js';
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

/** Jeton du lien « mot de passe oublié » : 30 minutes, et une seule utilisation (voir secretReinitialisation). */
const DUREE_LIEN_REINITIALISATION = '30m';
const BUT_REINITIALISATION = 'reinitialisation';

interface ContenuJetonReinitialisation {
  sub: string;
  but: typeof BUT_REINITIALISATION;
}

const LIEN_INVALIDE = 'Ce lien est invalide ou a expiré. Faites une nouvelle demande.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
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

  /**
   * « Mot de passe oublié » : envoie un lien de réinitialisation par email.
   * La réponse est toujours la même, que l'email existe ou non (on ne révèle pas les comptes existants).
   */
  async demanderReinitialisation(emailSaisi: string, adresseIP: string | null): Promise<void> {
    const email = emailSaisi.trim().toLowerCase();
    const utilisateur = await this.prisma.utilisateur.findUnique({ where: { email } });

    await this.audit.enregistrer({
      action: 'DEMANDE_REINITIALISATION',
      entite: 'Utilisateur',
      entiteId: utilisateur?.id ?? null,
      valeursApres: { email },
      adresseIP,
    });
    if (!utilisateur || !utilisateur.actif) return;

    const contenu: ContenuJetonReinitialisation = {
      sub: utilisateur.id,
      but: BUT_REINITIALISATION,
    };
    const jeton = await this.jwt.signAsync(contenu, {
      secret: this.secretReinitialisation(utilisateur.motDePasse),
      expiresIn: DUREE_LIEN_REINITIALISATION,
    });
    const adresseFrontend = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
    const lien = `${adresseFrontend}/reinitialiser-mot-de-passe?jeton=${encodeURIComponent(jeton)}`;

    // Envoi sans attendre : la réponse prend le même temps, que le compte existe ou non.
    void this.mail
      .envoyer({ a: utilisateur.email, ...emailReinitialisation(utilisateur.prenom, lien) })
      .catch((erreur: Error) =>
        this.logger.warn(
          `Email de réinitialisation non envoyé à ${utilisateur.email} : ${erreur.message}`,
        ),
      );
  }

  /** Enregistre le nouveau mot de passe choisi depuis le lien reçu par email. */
  async reinitialiser(
    jeton: string,
    motDePasse: string,
    adresseIP: string | null,
  ): Promise<{ email: string }> {
    // 1. Lire l'identifiant (sans encore faire confiance au jeton).
    const brut = this.jwt.decode<Partial<ContenuJetonReinitialisation> | null>(jeton);
    if (!brut?.sub || brut.but !== BUT_REINITIALISATION) {
      throw new BadRequestException(LIEN_INVALIDE);
    }
    const utilisateur = await this.prisma.utilisateur.findUnique({ where: { id: brut.sub } });
    if (!utilisateur || !utilisateur.actif) {
      throw new BadRequestException(LIEN_INVALIDE);
    }

    // 2. Vérifier la signature et la date d'expiration avec le secret propre à ce compte.
    try {
      await this.jwt.verifyAsync(jeton, {
        secret: this.secretReinitialisation(utilisateur.motDePasse),
      });
    } catch {
      throw new BadRequestException(LIEN_INVALIDE);
    }

    await this.prisma.utilisateur.update({
      where: { id: utilisateur.id },
      data: { motDePasse: await bcrypt.hash(motDePasse, 10) },
    });
    await this.audit.enregistrer({
      action: 'REINITIALISATION_MOT_DE_PASSE',
      entite: 'Utilisateur',
      entiteId: utilisateur.id,
      utilisateurId: utilisateur.id,
      adresseIP,
    });
    // L'écran se connecte ensuite tout seul avec cet email et le nouveau mot de passe.
    return { email: utilisateur.email };
  }

  /**
   * Le secret du lien contient l'empreinte du mot de passe actuel :
   * dès que le mot de passe change, tous les anciens liens deviennent invalides (lien à usage unique).
   * Il est aussi différent du secret des sessions : ce lien ne peut pas servir à se connecter.
   */
  private secretReinitialisation(empreinteMotDePasse: string): string {
    return `${this.config.getOrThrow<string>('JWT_SECRET')}:reinitialisation:${empreinteMotDePasse}`;
  }
}
