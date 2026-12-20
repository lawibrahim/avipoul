import {
  ArgumentMetadata,
  BadRequestException,
  Body,
  Injectable,
  PipeTransform,
  Type,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';

export interface ValidBodyOptions {
  /** Champs absents autorises (mise a jour partielle). */
  partial?: boolean;
  /** Le corps est un tableau d'elements du DTO. */
  each?: boolean;
}

function flattenErrors(errors: ValidationError[], parent = ''): string[] {
  const output: string[] = [];
  for (const error of errors) {
    const path = parent ? `${parent}.${error.property}` : error.property;
    if (error.constraints) {
      output.push(`${path}: ${Object.values(error.constraints).join(', ')}`);
    }
    if (error.children && error.children.length > 0) {
      output.push(...flattenErrors(error.children, path));
    }
  }
  return output;
}

/**
 * Valide un corps de requete avec class-validator SANS dependre de
 * `design:paramtypes` : sous tsx/esbuild, les metadonnees de decorateurs ne
 * sont pas emises et le ValidationPipe global ne voit pas les DTO.
 * Applique whitelist + forbidNonWhitelisted comme le pipe global prevu.
 */
@Injectable()
export class DtoValidationPipe implements PipeTransform {
  constructor(
    private readonly dtoClass: Type<object>,
    private readonly options: ValidBodyOptions = {},
  ) {}

  async transform(value: unknown, _metadata: ArgumentMetadata): Promise<unknown> {
    if (this.options.each && !Array.isArray(value)) {
      throw new BadRequestException('Un tableau est attendu');
    }
    const items: unknown[] = this.options.each ? (value as unknown[]) : [value];
    const output: object[] = [];

    for (const item of items) {
      if (item === null || typeof item !== 'object' || Array.isArray(item)) {
        throw new BadRequestException('Corps de requête invalide');
      }
      const instance = plainToInstance(this.dtoClass, item as object);
      const errors = await validate(instance, {
        whitelist: true,
        forbidNonWhitelisted: true,
        skipMissingProperties: this.options.partial === true,
      });
      if (errors.length > 0) {
        throw new BadRequestException({
          message: 'Données invalides',
          details: flattenErrors(errors),
        });
      }
      output.push(instance);
    }

    return this.options.each ? output : output[0];
  }
}

/**
 * Remplace `@Body()` pour un DTO : lie le corps ET le valide explicitement.
 * Usage : `@ValidBody(RegisterFermeAdminDto) dto: RegisterFermeAdminDto`.
 */
export function ValidBody(
  dtoClass: Type<object>,
  options: ValidBodyOptions = {},
): ParameterDecorator {
  return Body(new DtoValidationPipe(dtoClass, options));
}
