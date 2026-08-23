import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
} from 'class-validator';

export class TransfertStockDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsUUID()
  source_cycle_id!: string;

  @IsNotEmpty()
  @IsUUID()
  cible_cycle_id!: string;

  @IsNotEmpty()
  @IsString()
  @IsIn(['aliment', 'litiere', 'vaccin'])
  type_stock!: string;

  @IsOptional()
  @IsString()
  sous_type?: string;

  @IsOptional()
  @IsUUID()
  produit_id?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  quantite?: number;

  @IsOptional()
  @IsString()
  unite?: string;
}
