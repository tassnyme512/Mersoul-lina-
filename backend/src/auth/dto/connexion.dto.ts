import { IsEmail, IsString, MinLength } from 'class-validator';

/** Données envoyées par l'écran de connexion (US-01). */
export class ConnexionDto {
  @IsEmail({}, { message: "L'email n'est pas valide." })
  email: string;

  @IsString()
  @MinLength(1, { message: 'Le mot de passe est obligatoire.' })
  motDePasse: string;
}
