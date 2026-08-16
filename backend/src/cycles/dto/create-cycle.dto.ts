import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsPositive,
  IsUUID,
  Min,
} from 'class-validator';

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
  @IsString()
  created_by?: string;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}
