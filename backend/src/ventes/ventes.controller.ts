import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { VentesService } from './ventes.service.js';
import { CreateVenteDto } from './dto/create-vente.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class VentesController {
  constructor(@Inject(VentesService) private readonly ventesService: VentesService) {}

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/ventes')
  findByCycle(
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.ventesService.findByCycle(cycleId, requireFermeId(req.user));
  }

  @Get('ventes')
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.ventesService.findAll(requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID de la vente' })
  @Get('ventes/:id')
  findById(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.ventesService.findById(id, requireFermeId(req.user));
  }

  @Roles('admin', 'employe', 'comptable')
  @Post('ventes')
  create(
    @ValidBody(CreateVenteDto) dto: CreateVenteDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    if (
      req.user.role === 'employe' &&
      (dto.statut_paiement !== 'paye' || dto.mode_paiement !== 'especes')
    ) {
      throw new ForbiddenException(
        "L'employé ne peut enregistrer que des ventes payées comptant",
      );
    }
    return this.ventesService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la vente' })
  @Put('ventes/:id')
  update(
    @Param('id') id: string,
    @ValidBody(CreateVenteDto, { partial: true }) dto: Partial<CreateVenteDto>,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.ventesService.update(id, dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la vente' })
  @Delete('ventes/:id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.ventesService.remove(id, requireFermeId(req.user));
  }
}
