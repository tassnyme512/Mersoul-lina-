import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsEmail, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { ToBoolean } from '../../common/dto/active-filter.js';

export class CreateMemberDto {
  @IsUUID()
  companyId: string;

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

/** Update: the company is not changed here (the front desk moves a member when they change jobs). */
export class UpdateMemberDto extends PartialType(
  OmitType(CreateMemberDto, ['companyId'] as const),
) {
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** Filters: GET /api/members?companyId=…&search=ben */
export class ListMembersDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  /** Search in the last name, the first name or the email (autocomplete, REC-05). */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  active?: boolean;
}
