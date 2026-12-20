import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { SanteService } from './sante.service.js';
import { CreateMortaliteDto } from './dto/create-mortalite.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class SanteController {
  constructor(@Inject(SanteService) private readonly santeService: SanteService) {}

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/mortalites')
  findByCycle(
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.santeService.findByCycle(cycleId, requireFermeId(req.user));
  }

  @Post('mortalites')
  create(
    @ValidBody(CreateMortaliteDto) dto: CreateMortaliteDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.santeService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID de la mortalite' })
  @Get('mortalites/:id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.santeService.findOne(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la mortalite' })
  @Delete('mortalites/:id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.santeService.remove(id, requireFermeId(req.user));
  }
}
