import { IsNotEmpty, IsString, IsOptional, IsDateString } from 'class-validator';

export class CreateConflitDto {
  @IsNotEmpty()
  @IsString()
  entity!: string;

  @IsNotEmpty()
  @IsString()
  recordId!: string;

  @IsNotEmpty()
  @IsString()
  field!: string;

  @IsOptional()
  localValue?: unknown;

  @IsOptional()
  serverValue?: unknown;

  @IsOptional()
  @IsDateString()
  localUpdatedAt?: string;

  @IsOptional()
  @IsDateString()
  serverUpdatedAt?: string;

  @IsOptional()
  @IsString()
  localUserId?: string;

  @IsOptional()
  @IsString()
  serverUserId?: string;
}
