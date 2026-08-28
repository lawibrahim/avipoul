import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreatePeseeDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(6)
  semaine!: number;

  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  poids_moyen_kg!: number;

  @IsNotEmpty()
  @IsDateString()
  date_pesee!: string;
}
