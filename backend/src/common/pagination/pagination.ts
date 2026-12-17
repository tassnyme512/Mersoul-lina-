import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Pagination parameters shared by every list: ?page=1&size=20 */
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
  size?: number;
}

/** Shape of every list response. */
export interface Page<T> {
  elements: T[];
  total: number;
  page: number;
  size: number;
}

/** Converts page/size to skip/take for Prisma. */
export function toPrisma(pagination: PaginationDto) {
  const page = pagination.page ?? 1;
  const size = pagination.size ?? 20;
  return { page, size, skip: (page - 1) * size, take: size };
}
