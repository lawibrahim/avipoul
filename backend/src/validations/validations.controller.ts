import { Controller, Get, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { ValidationsService } from './validations.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';

@Controller('validations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable')
export class ValidationsController {
  constructor(@Inject(ValidationsService) private readonly validationsService: ValidationsService) {}

  @Get('a-valider')
  getAVaider(@Req() req: { user: AuthenticatedUser }) {
    return this.validationsService.getAVaider(requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID de la vente' })
  @Post('vente/:id/valider')
  validerVente(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.validationsService.validerVente(id, req.user.id, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du stock' })
  @Post('stock/:id/valider')
  validerStock(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.validationsService.validerStock(id, req.user.id, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID de la mortalite' })
  @Post('mortalite/:id/valider')
  validerMortalite(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.validationsService.validerMortalite(id, req.user.id, requireFermeId(req.user));
  }
}
