import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';

/**
 * Turns database errors into clear HTTP responses,
 * instead of a 500 error the frontend cannot make sense of.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const { status, message } = translate(error);
    response.status(status).json({ statusCode: status, message });
  }
}

function translate(error: Prisma.PrismaClientKnownRequestError) {
  switch (error.code) {
    // Value already used on a unique field (email, code, tax id…).
    case 'P2002': {
      const fields = affectedFields(error);
      return {
        status: HttpStatus.CONFLICT,
        message: fields ? `Cette valeur existe déjà (${fields}).` : 'Cette valeur existe déjà.',
      };
    }
    // Cannot delete: other data is linked to it.
    case 'P2003':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Impossible : des données y sont encore liées. Désactivez-le plutôt.',
      };
    // Enregistrement introuvable.
    case 'P2025':
      return { status: HttpStatus.NOT_FOUND, message: 'Élément introuvable.' };
    default:
      return { status: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Erreur de base de données.' };
  }
}

function affectedFields(error: Prisma.PrismaClientKnownRequestError): string | null {
  const meta = error.meta as Record<string, unknown> | undefined;
  const target =
    meta?.target ??
    (meta?.driverAdapterError as { cause?: { constraint?: { fields?: string[] } } })?.cause
      ?.constraint?.fields;
  if (Array.isArray(target)) return target.join(', ');
  if (typeof target === 'string') return target;
  return null;
}
