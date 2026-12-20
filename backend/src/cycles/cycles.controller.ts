import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { CyclesService } from './cycles.service.js';
import { CreateCycleDto } from './dto/create-cycle.dto.js';
import { UpdateCycleDto, UpdatePhaseDto } from './dto/update-cycle.dto.js';
import { CreatePeseeDto } from '../weighings/dto/create-pesee.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('cycles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CyclesController {
  constructor(@Inject(CyclesService) private readonly cyclesService: CyclesService) {}

  @Get()
  findAll(
    @Req() req: { user: AuthenticatedUser },
    @Query('statut') statut?: string,
  ) {
    return this.cyclesService.findAll(statut, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.findOne(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/stats')
  async getStats(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.getStats(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/finances')
  async getFinances(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.getFinances(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/performance')
  async getPerformance(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.getPerformance(id);
  }

  @Roles('admin', 'comptable')
  @Post()
  create(@ValidBody(CreateCycleDto) dto: CreateCycleDto, @Req() req: { user: AuthenticatedUser }) {
    return this.cyclesService.create(
      { ...dto, created_by: req.user.id },
      req.user.id,
      requireFermeId(req.user),
    );
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @ValidBody(UpdateCycleDto) dto: UpdateCycleDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.update(id, dto, req.user.id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Patch(':id/phase')
  async updatePhase(
    @Param('id') id: string,
    @ValidBody(UpdatePhaseDto) dto: UpdatePhaseDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.updatePhase(id, dto.phase, req.user.id);
  }

  @Roles('admin')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/verification-cloture')
  async verifierCloture(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.verifierCloture(id);
  }

  @Roles('admin')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Post(':id/cloture')
  async cloturer(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.cloturer(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/pesees')
  async getPesees(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.getPesees(id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Post(':id/pesees')
  async savePesee(
    @Param('id') id: string,
    @ValidBody(CreatePeseeDto) dto: CreatePeseeDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.savePesee(id, dto);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @ApiParam({ name: 'semaine', description: 'Numero de semaine' })
  @Delete(':id/pesees/:semaine')
  async deletePesee(
    @Param('id') id: string,
    @Param('semaine') semaine: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.cyclesService.assertAccess(id, requireFermeId(req.user));
    return this.cyclesService.deletePesee(id, parseInt(semaine, 10));
  }
}
