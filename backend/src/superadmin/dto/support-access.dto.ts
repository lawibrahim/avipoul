import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** Sections de donnees consultables en support (lecture seule, journalisee). */
export const SUPPORT_SECTIONS = [
  'utilisateurs',
  'cycles',
  'ventes',
  'stocks',
  'alertes',
  'finances',
] as const;

export type SupportSection = (typeof SUPPORT_SECTIONS)[number];

export function isSupportSection(value: unknown): value is SupportSection {
  return typeof value === 'string' && (SUPPORT_SECTIONS as readonly string[]).includes(value);
}

export class SupportAccessDto {
  @ApiProperty({ description: 'Motif obligatoire de la consultation support' })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  motif!: string;

  @ApiProperty({ enum: SUPPORT_SECTIONS })
  @IsIn(SUPPORT_SECTIONS)
  section!: SupportSection;
}
