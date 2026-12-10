import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

/**
 * Inscription publique : aucun champ `role` n'est accepté.
 * Le role est force a `employe` cote serveur ; la creation d'un compte
 * avec un role choisi passe par l'endpoint admin `/utilisateurs`
 * (CreateUtilisateurDto).
 */
export class RegisterDto {
  @IsNotEmpty()
  @IsString()
  nom!: string;

  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @IsNotEmpty()
  @MinLength(6)
  mot_de_passe!: string;

  @IsOptional()
  @IsString()
  prenom?: string;

  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsString()
  adresse?: string;
}
