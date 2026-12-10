import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  mot_de_passe_actuel!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  nouveau_mot_de_passe!: string;
}
