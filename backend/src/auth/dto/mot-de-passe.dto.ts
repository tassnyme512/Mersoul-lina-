import { IsEmail, IsString, Matches, MinLength } from 'class-validator';
import { MESSAGE_MOT_DE_PASSE, MOT_DE_PASSE } from '../../utilisateurs/dto/utilisateur.dto.js';

/** « Mot de passe oublié » : l'utilisateur donne seulement son email. */
export class MotDePasseOublieDto {
  @IsEmail({}, { message: "L'email n'est pas valide." })
  email: string;
}

/** Nouveau mot de passe, choisi depuis le lien reçu par email. */
export class ReinitialiserMotDePasseDto {
  @IsString()
  @MinLength(1, { message: 'Le lien est incomplet.' })
  jeton: string;

  @IsString()
  @Matches(MOT_DE_PASSE, { message: MESSAGE_MOT_DE_PASSE })
  motDePasse: string;
}
