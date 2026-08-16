import {
  IsDateString,
  IsNotEmpty,
  IsInt,
  IsPositive,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateMortaliteDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsString()
  cycle_id!: string;

  @IsNotEmpty()
  @IsDateString()
  date!: string;

  @IsNotEmpty()
  @IsInt()
  @IsPositive()
  nombre!: number;

  @IsOptional()
  @IsString()
  cause?: string;
}
