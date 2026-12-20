import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { OutgoingStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';

/** Recording an item a company sends from the front desk (SOR-01). */
export class CreateOutgoingMailDto {
  @IsUUID()
  siteId: string;

  @IsUUID()
  companyId: string;

  /** External recipient: a person or an organization. */
  @IsString()
  @MinLength(2, { message: 'Indiquez le destinataire.' })
  @MaxLength(200)
  recipient: string;

  @IsString()
  @MinLength(5, { message: 'Indiquez l’adresse de livraison.' })
  @MaxLength(300)
  address: string;

  /** Without a carrier: delivered by hand. */
  @IsOptional()
  @IsUUID()
  carrierId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  trackingNumber?: string;

  /** Phone number of the delivery driver (optional). */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  driverPhone?: string;
}

/** Handing the item to the carrier: PREPARED → SENT (SOR-02). */
export class SendOutgoingMailDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  trackingNumber?: string;
}

/** Filters: GET /api/outgoing-mails?siteId=…&status=PREPARED&search=…&page=1 */
export class ListOutgoingMailsDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsEnum(OutgoingStatus)
  status?: OutgoingStatus;

  /** Search in the number, the company, the recipient and the tracking number. */
  @IsOptional()
  @IsString()
  search?: string;
}

/** The two attachments of an outgoing item: scan of the document, proof of deposit. */
export type FileKind = 'scan' | 'proof';
