import { IsNotEmpty, IsString, IsOptional, IsBoolean, IsUUID, IsDateString } from 'class-validator';

export class CreateVaccinationDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsUUID()
  cycle_id!: string;

  @IsOptional()
  @IsUUID()
  produit_id?: string;

  @IsNotEmpty()
  @IsString()
  produit!: string;

  @IsNotEmpty()
  @IsString()
  date_prevue!: string;

  @IsOptional()
  @IsString()
  date_realisee?: string;

  @IsOptional()
  quantite_utilisee?: number;

  @IsOptional()
  @IsBoolean()
  rappel?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}
