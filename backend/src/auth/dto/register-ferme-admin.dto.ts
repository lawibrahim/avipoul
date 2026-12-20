import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RegisterDto } from './register.dto.js';

/**
 * Inscription publique : cree une ferme et son premier admin.
 * Aucun champ `role` ni `ferme_id` n'est accepte (whitelist stricte globale).
 */
export class RegisterFermeAdminDto extends RegisterDto {
  @ApiProperty({ description: 'Nom de la ferme creee avec le compte admin' })
  @IsNotEmpty()
  @IsString()
  nom_ferme!: string;

  /**
   * Prenom obligatoire a l'inscription (decision proprietaire du 2026-12-19).
   * ATTENTION : `RegisterDto.prenom` porte `@IsOptional` ; l'heritage fait que
   * la surcharge seule ne garantit pas l'absence. La garantie est la
   * validation explicite de `AuthService.registerFermeAdmin`.
   */
  @ApiProperty({ description: "Prenom de l'admin (obligatoire a l'inscription)" })
  @IsNotEmpty()
  @IsString()
  declare prenom: string;
}
