import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Confidentiality, Priority, MailStatus, MailType } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { ToBoolean } from '../../common/dto/active-filter.js';

/**
 * A recipient typed at the front desk: the person does not have to be registered in advance.
 * Known email in the chosen company: that member is used. Known in another company of the site:
 * the member is moved to the chosen company (they changed jobs). Unknown: a new member is created.
 */
export class RecipientDto {
  @IsEmail({}, { message: "L'email du destinataire n'est pas valide." })
  @MaxLength(160)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName: string;
}

/** Recording a mail at the front desk (REC-03 to REC-08). The number and the date are set by the server. */
export class CreateMailDto {
  @IsUUID()
  siteId: string;

  @IsEnum(MailType)
  type: MailType;

  /** Optional: a hand-delivered letter has no carrier. */
  @IsOptional()
  @IsUUID()
  carrierId?: string;

  /** Required for registered mail (RG-4). */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  trackingNumber?: string;

  /** Phone number of the delivery driver (optional). */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  driverPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  sender?: string;

  /** Not allowed for a confidential document. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @IsOptional()
  @IsEnum(Confidentiality)
  confidentiality?: Confidentiality;

  @IsUUID()
  companyId: string;

  /** Empty = mail addressed to the whole company. */
  @IsOptional()
  @IsUUID()
  memberId?: string;

  /** In place of memberId: a person typed by the receptionist (see RecipientDto). */
  @IsOptional()
  @ValidateNested()
  @Type(() => RecipientDto)
  recipient?: RecipientDto;

  @IsUUID()
  locationId: string;
}

/** Correction of the received date by a manager (REC-02). */
export class FixDateDto {
  @Type(() => Date)
  @IsDate({ message: 'La date de réception doit être une date valide.' })
  receivedAt: Date;
}

/** List filters: GET /api/mails?siteId=…&status=NOTIFIED&search=TUN-2026 */
export class ListMailsDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsEnum(MailStatus)
  status?: MailStatus;

  @IsOptional()
  @IsEnum(MailType)
  type?: MailType;

  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  companyId?: string;

  /** Search in the internal number, the tracking number, the company and the recipient. */
  @IsOptional()
  @IsString()
  search?: string;

  /** ?urgent=true: urgent mail only. */
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  urgent?: boolean;
}

/** GET /api/mails/counters?siteId=… */
export class CountersDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}
