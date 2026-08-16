import { IsOptional, IsString, IsBoolean, IsDateString } from 'class-validator';

export class UpdateRisqueDto {
  @IsOptional()
  @IsString()
  categorie?: string;

  @IsOptional()
  @IsString()
  description?: string;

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
