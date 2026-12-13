import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Paramètres de pagination communs à toutes les listes : ?page=1&taille=20 */
export class PaginationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  taille?: number;
}

/** Forme de toutes les réponses de liste. */
export interface Page<T> {
  elements: T[];
  total: number;
  page: number;
  taille: number;
}

/** Convertit page/taille en skip/take pour Prisma. */
export function versPrisma(pagination: PaginationDto) {
  const page = pagination.page ?? 1;
  const taille = pagination.taille ?? 20;
  return { page, taille, skip: (page - 1) * taille, take: taille };
}
