import { IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { RegisterDto } from './register.dto.js';
import { USER_ROLES, type UserRole } from '../../common/constants.js';

/**
 * Creation d'un utilisateur par un administrateur authentifie.
 * Seul cet endpoint accepte un `role` explicite, contraint a l'enum.
 */
export class CreateUtilisateurDto extends RegisterDto {
  @ApiPropertyOptional({ enum: USER_ROLES })
  @IsOptional()
  @IsIn(USER_ROLES)
  role?: UserRole;
}
