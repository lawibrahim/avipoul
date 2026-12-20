import {
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { AlertesService } from './alertes.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';

@Controller('alertes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlertesController {
  constructor(@Inject(AlertesService) private readonly alertesService: AlertesService) {}

  @Get()
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.alertesService.findAll(requireFermeId(req.user));
  }

  @Get('toutes')
  findAllWithResolved(@Req() req: { user: AuthenticatedUser }) {
    return this.alertesService.findAllWithResolved(requireFermeId(req.user));
  }

  @Get('non-resolues')
  getNonResolues(@Req() req: { user: AuthenticatedUser }) {
    return this.alertesService.getAlertesNonResolues(requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: "ID de l'alerte" })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.alertesService.findOne(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: "ID de l'alerte" })
  @Patch(':id/resoudre')
  markAsResolue(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.alertesService.markAsResolue(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: "ID de l'alerte" })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.alertesService.remove(id, requireFermeId(req.user));
  }
}
