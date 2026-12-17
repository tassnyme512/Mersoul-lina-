import { IsEmail, IsString, Matches, MinLength } from 'class-validator';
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
