import { Controller, Get, Inject, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RechercheService } from './recherche.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';

@Controller('recherche')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class RechercheController {
  constructor(@Inject(RechercheService) private readonly rechercheService: RechercheService) {}

  @Get()
  rechercher(
    @Query('q') q: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.rechercheService.rechercher(
      q || '',
      req.user.role,
      requireFermeId(req.user),
    );
  }
}
