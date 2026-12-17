import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class FiltreSiteDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}

/** « Garder N jours de plus » avant de reproposer le retour à l'expéditeur. */
export class ReporterRetourDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30, { message: 'On ne peut pas reporter le retour de plus de 30 jours.' })
  jours: number = 5;
}
