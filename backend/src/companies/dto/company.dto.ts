import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ContractType } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { ToBoolean } from '../../common/dto/active-filter.js';

/** A first member, entered on the "New company" screen. */
export class NewMemberDto {
  @IsString()
  @MinLength(1)
  lastName: string;

  @IsString()
  @MinLength(1)
  firstName: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

export class CreateCompanyDto {
  @IsUUID()
  siteId: string;

  @IsString()
  @MinLength(2)
  companyName: string;

  @IsString()
  @MinLength(3)
  taxId: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  officeNumber?: string;

  @IsEnum(ContractType)
  contractType: ContractType;

  /** Optional: members created together with the company. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => NewMemberDto)
  members?: NewMemberDto[];
}

/** Update: every field is optional, and a company can be reactivated (active: true). */
export class UpdateCompanyDto extends PartialType(
  OmitType(CreateCompanyDto, ['members'] as const),
) {
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** List filters: GET /api/companies?siteId=…&search=data&contractType=DOMICILIATION */
export class ListCompaniesDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  /** Search in the company name (autocomplete at reception, REC-05). */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(ContractType)
  contractType?: ContractType;

  /** By default, only active companies are listed. ?active=false to see the deactivated ones. */
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  active?: boolean;
}
