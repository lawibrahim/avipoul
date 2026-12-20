import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

/**
 * Champs communs de creation d'un compte. Aucun champ `role` ni `ferme_id`
 * n'est accepte ici : l'inscription publique passe par
 * RegisterFermeAdminDto (ferme + premier admin), et la creation d'un compte
 * de ferme par un admin passe par l'endpoint `/utilisateurs`
 * (CreateUtilisateurDto, roles employe/comptable uniquement).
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
