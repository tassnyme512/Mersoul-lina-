import { OmitType, PartialType } from '@nestjs/mapped-types';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';
import { Role } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { ToBoolean } from '../../common/dto/active-filter.js';

/** Password rule: at least 8 characters, including a letter and a digit. */
export const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
export const PASSWORD_MESSAGE =
  'Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.';

export class CreateUserDto {
  @IsString()
  @MinLength(1)
  lastName: string;

  @IsString()
  @MinLength(1)
  firstName: string;

  @IsEmail()
  email: string;

  /** Optional: without a password, an invitation email lets the person choose one. */
  @IsOptional()
  @Matches(PASSWORD, { message: PASSWORD_MESSAGE })
  password?: string;

  @IsEnum(Role)
  role: Role;

  /** Sites the user is assigned to: at least one (specification §2). */
  @IsArray()
  @ArrayMinSize(1, { message: 'Un utilisateur doit être affecté à au moins un site.' })
  @IsUUID('all', { each: true })
  siteIds: string[];
}

/** Update: the password is changed through a separate route. */
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'] as const)) {
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ChangePasswordDto {
  @Matches(PASSWORD, { message: PASSWORD_MESSAGE })
  password: string;
}

/** Filters: GET /api/users?siteId=…&role=RECEPTIONIST&search=… */
export class ListUsersDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  active?: boolean;
}
