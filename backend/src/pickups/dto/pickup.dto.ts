import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IdDocumentType } from '../../generated/prisma/enums.js';

/** A handover at the counter (RET-02 to RET-05): one or several mails, a single signature (RET-07). */
export class RecordPickupDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choisissez au moins un courrier à remettre.' })
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  mailIds: string[];

  /**
   * Member of the company who comes to collect (the recipient, or a colleague acting as proxy).
   * Missing: external proxy, identified by collectorName.
   */
  @IsOptional()
  @IsUUID()
  memberId?: string;

  /** Name of the person collecting, if not a registered member (proxy, RET-06). */
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Indiquez le nom complet de la personne qui retire.' })
  @MaxLength(120)
  collectorName?: string;

  @IsEnum(IdDocumentType, { message: "Le type de pièce d'identité n'est pas valide." })
  idDocumentType: IdDocumentType;

  /** Last four characters of the ID document number (never the full number: limited data collection). */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{4}$/, {
    message: 'Saisissez les 4 derniers caractères du numéro de la pièce (lettres ou chiffres).',
  })
  idDocumentLastChars: string;

  /** Signature drawn on screen, as a PNG image (data URL "data:image/png;base64,…"). */
  @IsString()
  @Matches(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, {
    message: 'La signature est obligatoire.',
  })
  @MaxLength(900_000, { message: 'La signature est trop lourde.' })
  signature: string;
}

/** Mail waiting for pickup (search by number, "Expected today" list). */
export class ListToHandOverDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  companyId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  search?: string;
}
