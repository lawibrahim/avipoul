import { IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRemiseVolumeDto {
  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  seuil_min!: number;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  seuil_max!: number | null;

  @ApiProperty({ example: 5 })
  @IsNumber()
  @Min(0)
  remise_pct!: number;
}
