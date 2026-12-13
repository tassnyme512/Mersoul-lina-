import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';

/**
 * Traduit les erreurs de la base de données en réponses HTTP claires,
 * au lieu d'une erreur 500 incompréhensible pour le frontend.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(erreur: Prisma.PrismaClientKnownRequestError, hote: ArgumentsHost) {
    const reponse = hote.switchToHttp().getResponse();
    const { statut, message } = traduire(erreur);
    reponse.status(statut).json({ statusCode: statut, message });
  }
}

function traduire(erreur: Prisma.PrismaClientKnownRequestError) {
  switch (erreur.code) {
    // Valeur déjà utilisée sur un champ unique (email, code, matricule fiscal…).
    case 'P2002': {
      const champs = champsConcernes(erreur);
      return {
        statut: HttpStatus.CONFLICT,
        message: champs ? `Cette valeur existe déjà (${champs}).` : 'Cette valeur existe déjà.',
      };
    }
    // Suppression impossible : d'autres données y sont liées.
    case 'P2003':
      return {
        statut: HttpStatus.CONFLICT,
        message: 'Impossible : des données y sont encore liées. Désactivez-le plutôt.',
      };
    // Enregistrement introuvable.
    case 'P2025':
      return { statut: HttpStatus.NOT_FOUND, message: 'Élément introuvable.' };
    default:
      return { statut: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Erreur de base de données.' };
  }
}

function champsConcernes(erreur: Prisma.PrismaClientKnownRequestError): string | null {
  const meta = erreur.meta as Record<string, unknown> | undefined;
  const cible =
    meta?.target ??
    (meta?.driverAdapterError as { cause?: { constraint?: { fields?: string[] } } })?.cause
      ?.constraint?.fields;
  if (Array.isArray(cible)) return cible.join(', ');
  if (typeof cible === 'string') return cible;
  return null;
}
