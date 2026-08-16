import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateClientDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsString()
  nom!: string;

  @IsNotEmpty()
  @IsEnum(['menage', 'restaurant', 'hotel', 'boucherie', 'revendeur'])
  type_client!: 'menage' | 'restaurant' | 'hotel' | 'boucherie' | 'revendeur';

  @IsOptional()
  @IsString()
  contact?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  adresse?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsDateString()
  updated_at?: string;
}
