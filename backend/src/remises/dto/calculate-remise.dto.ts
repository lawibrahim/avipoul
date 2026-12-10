import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CalculateRemiseDto {
  @ApiProperty({ example: 'menage' })
  @IsString()
  @IsNotEmpty()
  type_client!: string;

  @ApiProperty({ example: 200 })
  @IsNumber()
  @Min(1)
  quantite!: number;
}
