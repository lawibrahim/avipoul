import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateRemiseTypeClientDto {
  @ApiProperty({ example: 'menage' })
  @IsString()
  @IsNotEmpty()
  type_client!: string;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  remise_pct!: number;
}
