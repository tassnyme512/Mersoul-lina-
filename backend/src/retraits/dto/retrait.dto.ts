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
import { TypePiece } from '../../generated/prisma/enums.js';

/** Une remise au comptoir (RET-02 à RET-05) : un ou plusieurs courriers, une seule signature (RET-07). */
export class EnregistrerRetraitDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choisissez au moins un courrier à remettre.' })
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  courrierIds: string[];

  /**
   * Membre de la société qui vient retirer (le destinataire, ou un collègue mandataire).
   * Absent : mandataire extérieur, identifié par nomRetirant.
   */
  @IsOptional()
  @IsUUID()
  membreId?: string;

  /** Nom de la personne qui retire, si ce n'est pas un membre enregistré (mandataire, RET-06). */
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Indiquez le nom complet de la personne qui retire.' })
  @MaxLength(120)
  nomRetirant?: string;

  @IsEnum(TypePiece, { message: "Le type de pièce d'identité n'est pas valide." })
  typePiece: TypePiece;

  /** Quatre derniers caractères du numéro de la pièce (jamais le numéro complet : collecte limitée). */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{4}$/, {
    message: 'Saisissez les 4 derniers caractères du numéro de la pièce (lettres ou chiffres).',
  })
  pieceDerniersCaracteres: string;

  /** Signature dessinée à l'écran, en image PNG (data URL « data:image/png;base64,… »). */
  @IsString()
  @Matches(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, {
    message: 'La signature est obligatoire.',
  })
  @MaxLength(900_000, { message: 'La signature est trop lourde.' })
  signature: string;
}

/** Courriers qui attendent leur retrait (recherche par numéro, liste « Attendus aujourd'hui »). */
export class ListerARemettreDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  societeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  recherche?: string;
}
