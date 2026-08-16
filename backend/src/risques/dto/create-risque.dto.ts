import { IsNotEmpty, IsString, IsOptional, IsBoolean, IsDateString } from 'class-validator';

export class CreateRisqueDto {
  @IsNotEmpty()
  @IsString()
  categorie!: string;

  @IsNotEmpty()
  @IsString()
  description!: string;

  @IsOptional()
  @IsString()
  mesure_preventive?: string;

  @IsOptional()
  @IsString()
  seuil_alerte?: string;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}
