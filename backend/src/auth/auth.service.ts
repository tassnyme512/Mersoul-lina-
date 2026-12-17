import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserEntity } from '../users/entities/user.entity.js';
import { MailService } from '../mail/mail.service.js';
import { invitationEmail, resetEmail } from '../notifications/email-templates.js';
import type { LoginDto } from './dto/login.dto.js';
import type { TokenPayload, AuthUser } from './types/auth-user.js';

/** Single message for every failure: we never reveal whether the email exists. */
const FAILURE_MESSAGE = 'Email ou mot de passe incorrect.';

/**
 * Dummy hash compared when the email does not exist, so the response
 * takes the same time in every case (existing emails cannot be guessed).
 */
const DUMMY_HASH = bcrypt.hashSync('mot-de-passe-factice', 10);

const SITE_SUMMARIES = { select: { id: true, code: true, name: true } } as const;

/** Token of the "forgot password" link: 30 minutes, single use (see resetSecret). */
const RESET_LINK_DURATION = '30m';
const RESET_PURPOSE = 'reset';
/** Invitation link of a new account: 7 days, single use as well. */
const INVITATION_LINK_DURATION = '7d';

interface ResetTokenPayload {
  sub: string;
  purpose: typeof RESET_PURPOSE;
}

const INVALID_LINK = 'Ce lien est invalide ou a expiré. Faites une nouvelle demande.';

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
   * Login with email and password (US-01).
   * Returns a token to send afterwards in the header: Authorization: Bearer <token>.
   */
  async login(data: LoginDto, ipAddress: string | null) {
    const email = data.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { sites: SITE_SUMMARIES },
    });

    const passwordMatches = await bcrypt.compare(data.password, user?.password ?? DUMMY_HASH);

    if (!user || !user.active || !passwordMatches) {
      await this.audit.save({
        action: 'LOGIN_FAILED',
        entity: 'User',
        entityId: user?.id ?? null,
        valuesAfter: { email },
        ipAddress,
      });
      throw new UnauthorizedException(FAILURE_MESSAGE);
    }

    const content: TokenPayload = { sub: user.id };
    const accessToken = await this.jwt.signAsync(content);

    await this.audit.save({
      action: 'LOGIN',
      entity: 'User',
      entityId: user.id,
      userId: user.id,
      ipAddress,
    });

    const { password: _password, sites, ...profile } = user;
    return {
      accessToken,
      user: { ...new UserEntity(profile), sites },
    };
  }

  /** Profile of the signed-in user, with their sites (GET /api/auth/me). */
  async profile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { sites: SITE_SUMMARIES },
    });
    const { password: _password, sites, ...profile } = user;
    return { ...new UserEntity(profile), sites };
  }

  /**
   * Reloads the user from the database on every request: a deactivated account, or one removed from a site,
   * loses its rights immediately, without waiting for its token to expire.
   * Returns null if the account no longer exists or is deactivated.
   */
  async loadAuthUser(userId: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { sites: { select: { id: true } } },
    });
    if (!user || !user.active) {
      return null;
    }
    return {
      id: user.id,
      email: user.email,
      lastName: user.lastName,
      firstName: user.firstName,
      role: user.role,
      siteIds: user.sites.map((site) => site.id),
    };
  }

  /**
   * "Forgot password": sends a reset link by email.
   * The response is always the same, whether the email exists or not (existing accounts are never revealed).
   */
  async requestReset(enteredEmail: string, ipAddress: string | null): Promise<void> {
    const email = enteredEmail.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    await this.audit.save({
      action: 'RESET_REQUESTED',
      entity: 'User',
      entityId: user?.id ?? null,
      valuesAfter: { email },
      ipAddress,
    });
    if (!user || !user.active) return;

    const link = await this.passwordLink(user.id, user.password, RESET_LINK_DURATION);

    // Sent without waiting: the response takes the same time whether the account exists or not.
    void this.mail
      .send({ to: user.email, ...resetEmail(user.firstName, link) })
      .catch((error: Error) =>
        this.logger.warn(`Reset email not sent to ${user.email}: ${error.message}`),
      );
  }

  /** Saves the new password chosen from the link received by email. */
  async reset(
    token: string,
    password: string,
    ipAddress: string | null,
  ): Promise<{ email: string }> {
    // 1. Read the user id (without trusting the token yet).
    const decoded = this.jwt.decode<Partial<ResetTokenPayload> | null>(token);
    if (!decoded?.sub || decoded.purpose !== RESET_PURPOSE) {
      throw new BadRequestException(INVALID_LINK);
    }
    const user = await this.prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user || !user.active) {
      throw new BadRequestException(INVALID_LINK);
    }

    // 2. Check the signature and the expiry date with this account's own secret.
    try {
      await this.jwt.verifyAsync(token, {
        secret: this.resetSecret(user.password),
      });
    } catch {
      throw new BadRequestException(INVALID_LINK);
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { password: await bcrypt.hash(password, 10) },
    });
    await this.audit.save({
      action: 'PASSWORD_RESET',
      entity: 'User',
      entityId: user.id,
      userId: user.id,
      ipAddress,
    });
    // The screen then signs in automatically with this email and the new password.
    return { email: user.email };
  }

  /**
   * Invitation of a new account (sent by the super administrator):
   * the email contains a link, valid 7 days, to choose a first password.
   * Throws if the email could not be sent, so the screen can say so.
   */
  async sendInvitation(userId: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const link = await this.passwordLink(user.id, user.password, INVITATION_LINK_DURATION);
    await this.mail.send({ to: user.email, ...invitationEmail(user.firstName, link) });
  }

  /** Profile screen: the user's latest logins (date and IP address). */
  recentLogins(userId: string) {
    return this.audit.logins(userId);
  }

  /** Profile screen: the user changes their own name. */
  async updateProfile(userId: string, data: { firstName?: string; lastName?: string }) {
    const before = await this.profile(userId);
    this.audit.rememberBefore({ firstName: before.firstName, lastName: before.lastName });
    await this.prisma.user.update({ where: { id: userId }, data });
    return this.profile(userId);
  }

  /** Profile screen: the user changes their own password, after typing the current one. */
  async changeOwnPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    ipAddress: string | null,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new BadRequestException('Le mot de passe actuel est incorrect.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: await bcrypt.hash(newPassword, 10) },
    });
    await this.audit.save({
      action: 'PASSWORD_CHANGED',
      entity: 'User',
      entityId: userId,
      userId,
      ipAddress,
    });
  }

  /** Link to the "New password" screen, signed with the account's own secret. */
  private async passwordLink(
    userId: string,
    passwordHash: string,
    duration: typeof RESET_LINK_DURATION | typeof INVITATION_LINK_DURATION,
  ) {
    const content: ResetTokenPayload = { sub: userId, purpose: RESET_PURPOSE };
    const token = await this.jwt.signAsync(content, {
      secret: this.resetSecret(passwordHash),
      expiresIn: duration,
    });
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
    return `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
  }

  /**
   * The link secret contains the hash of the current password:
   * as soon as the password changes, every older link becomes invalid (single-use link).
   * It also differs from the session secret: this link cannot be used to sign in.
   */
  private resetSecret(passwordHash: string): string {
    return `${this.config.getOrThrow<string>('JWT_SECRET')}:reinitialisation:${passwordHash}`;
  }
}
