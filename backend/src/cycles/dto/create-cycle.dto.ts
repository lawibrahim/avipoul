import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export const POIDS_SOURCES = ['default', 'pesee'] as const;

export class CreateCycleDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsDateString()
  date_reception!: string;

  @IsNotEmpty()
  @IsInt()
  @IsPositive()
  effectif_initial!: number;

  @IsNotEmpty()
  @IsPositive()
  cout_achat_poussins!: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  poids_initial_g?: number;

  @IsOptional()
  @IsIn(POIDS_SOURCES as unknown as string[])
  poids_initial_source?: string;

  @IsOptional()
  @IsString()
  created_by?: string;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}
