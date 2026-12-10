import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SetRemiseModeDto {
  @ApiProperty({ enum: ['type_client', 'volume', 'aucun'] })
  @IsEnum(['type_client', 'volume', 'aucun'])
  @IsNotEmpty()
  mode!: 'type_client' | 'volume' | 'aucun';
}
