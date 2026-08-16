import {
  IsDateString,
  IsDecimal,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateDepenseDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsString()
  cycle_id!: string;

  @IsNotEmpty()
  @IsEnum(['poussins', 'aliments', 'veterinaire', 'infrastructure', 'imprevu'])
  categorie!: 'poussins' | 'aliments' | 'veterinaire' | 'infrastructure' | 'imprevu';

  @IsNotEmpty()
  @IsDecimal()
  montant!: number;

  @IsNotEmpty()
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}
