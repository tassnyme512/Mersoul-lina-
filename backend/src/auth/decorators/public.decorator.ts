import { SetMetadata } from '@nestjs/common';

export const PUBLIC_KEY = 'public';

/**
 * Makes a route reachable without being signed in.
 * By default, every API route requires a login.
 *
 * @example
 * @Public()
 * @Get('health')
 */
export const Public = () => SetMetadata(PUBLIC_KEY, true);
