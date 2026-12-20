import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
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
  @IsNumber()
  @Min(0)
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
