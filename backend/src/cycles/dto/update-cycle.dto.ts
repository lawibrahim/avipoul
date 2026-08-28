import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';
import { POIDS_SOURCES } from './create-cycle.dto.js';

export class UpdateCycleDto {
  @IsOptional()
  @IsDateString()
  date_reception?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  effectif_initial?: number;

  @IsOptional()
  @IsPositive()
  cout_achat_poussins?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  poids_initial_g?: number;

  @IsOptional()
  @IsIn(POIDS_SOURCES as unknown as string[])
  poids_initial_source?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  poids_moyen_final_kg?: number | null;

  @IsOptional()
  @IsIn([...POIDS_SOURCES, null] as unknown as string[])
  poids_final_source?: string | null;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}

export class UpdatePhaseDto {
  @IsNotEmpty()
  @IsString()
  phase!: string;
}
