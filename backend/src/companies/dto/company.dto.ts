import { PartialType } from '@nestjs/mapped-types';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { ContractType } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { ToBoolean } from '../../common/dto/active-filter.js';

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
}

/** Update: every field is optional, and a company can be reactivated (active: true). */
export class UpdateCompanyDto extends PartialType(CreateCompanyDto) {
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
