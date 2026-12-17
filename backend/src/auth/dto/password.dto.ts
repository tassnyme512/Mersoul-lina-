import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { PASSWORD_MESSAGE, PASSWORD } from '../../users/dto/user.dto.js';

/** "Forgot password": the user only gives their email. */
export class ForgotPasswordDto {
  @IsEmail({}, { message: "L'email n'est pas valide." })
  email: string;
}

/** New password, chosen from the link received by email. */
export class ResetPasswordDto {
  @IsString()
  @MinLength(1, { message: 'Le lien est incomplet.' })
  token: string;

  @IsString()
  @Matches(PASSWORD, { message: PASSWORD_MESSAGE })
  password: string;
}

/** Profile screen: the user changes their own password. */
export class ChangeOwnPasswordDto {
  @IsString()
  @MinLength(1, { message: 'Saisissez votre mot de passe actuel.' })
  currentPassword: string;

  @IsString()
  @Matches(PASSWORD, { message: PASSWORD_MESSAGE })
  password: string;
}

/** Profile screen: the user changes their own name (role, email and sites stay with the super admin). */
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  lastName?: string;
}
