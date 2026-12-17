import { IsEmail, IsString, MinLength } from 'class-validator';

/** Data sent by the login screen (US-01). */
export class LoginDto {
  @IsEmail({}, { message: "L'email n'est pas valide." })
  email: string;

  @IsString()
  @MinLength(1, { message: 'Le mot de passe est obligatoire.' })
  password: string;
}
