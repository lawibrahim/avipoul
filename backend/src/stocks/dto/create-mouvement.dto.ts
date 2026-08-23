import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
} from 'class-validator';

const SOUS_TYPES_VALIDES: Record<string, string[]> = {
  aliment: ['demarrage', 'croissance', 'finition', 'ponte'],
  litiere: ['copeaux_bois', 'paille', 'cosse_riz'],
};

export class CreateMouvementDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsNotEmpty()
  @IsString()
  cycle_id!: string;

  @IsNotEmpty()
  @IsString()
  @IsIn(['aliment', 'vaccin', 'litiere'])
  type_stock!: string;

  @IsOptional()
  @IsString()
  sous_type?: string;

  @IsNotEmpty()
  @IsString()
  @IsIn(['entree', 'sortie'])
  sens!: string;

  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  quantite!: number;

  @IsOptional()
  @IsString()
  unite?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  cout?: number;

  @IsNotEmpty()
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  fournisseur?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  @IsIn(['transfert_cycle', 'peremption'])
  motif?: string;
}
