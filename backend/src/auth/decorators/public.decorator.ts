import { SetMetadata } from '@nestjs/common';

export const CLE_PUBLIC = 'public';

/**
 * Rend une route accessible sans être connecté.
 * Par défaut, toutes les routes de l'API exigent une connexion.
 *
 * @example
 * @Public()
 * @Get('health')
 */
export const Public = () => SetMetadata(CLE_PUBLIC, true);
