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

@Controller('cycles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CyclesController {
  constructor(@Inject(CyclesService) private readonly cyclesService: CyclesService) {}

  @Get()
  findAll(@Query('statut') statut?: string) {
    return this.cyclesService.findAll(statut);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.cyclesService.findOne(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/stats')
  getStats(@Param('id') id: string) {
    return this.cyclesService.getStats(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/finances')
  getFinances(@Param('id') id: string) {
    return this.cyclesService.getFinances(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/performance')
  getPerformance(@Param('id') id: string) {
    return this.cyclesService.getPerformance(id);
  }

  @Roles('admin', 'comptable')
  @Post()
  create(
    @Body() dto: CreateCycleDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.cyclesService.create({
      ...dto,
      created_by: req.user.id,
    });
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCycleDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.cyclesService.update(id, dto, req.user.id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Patch(':id/phase')
  updatePhase(
    @Param('id') id: string,
    @Body() dto: UpdatePhaseDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.cyclesService.updatePhase(id, dto.phase, req.user.id);
  }

  @Roles('admin')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/verification-cloture')
  verifierCloture(@Param('id') id: string) {
    return this.cyclesService.verifierCloture(id);
  }

  @Roles('admin')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Post(':id/cloture')
  cloturer(@Param('id') id: string) {
    return this.cyclesService.cloturer(id);
  }

  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get(':id/pesees')
  getPesees(@Param('id') id: string) {
    return this.cyclesService.getPesees(id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Post(':id/pesees')
  savePesee(
    @Param('id') id: string,
    @Body() dto: CreatePeseeDto,
  ) {
    return this.cyclesService.savePesee(id, dto);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @ApiParam({ name: 'semaine', description: 'Numero de semaine' })
  @Delete(':id/pesees/:semaine')
  deletePesee(
    @Param('id') id: string,
    @Param('semaine') semaine: string,
  ) {
    return this.cyclesService.deletePesee(id, parseInt(semaine, 10));
  }
}
