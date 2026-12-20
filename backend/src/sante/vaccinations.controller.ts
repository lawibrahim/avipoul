import {
  Body,
  Controller,
  Delete,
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
import { VaccinationsService } from './vaccinations.service.js';
import { CreateVaccinationDto } from './dto/create-vaccination.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class VaccinationsController {
  constructor(
    @Inject(VaccinationsService)
    private readonly vaccinationsService: VaccinationsService,
  ) {}

  @Get('vaccinations')
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.vaccinationsService.findAll(requireFermeId(req.user));
  }

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/vaccinations')
  findByCycle(
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.vaccinationsService.findByCycle(cycleId, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID de la vaccination' })
  @Get('vaccinations/:id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.vaccinationsService.findOne(id, requireFermeId(req.user));
  }

  @Post('vaccinations')
  create(
    @ValidBody(CreateVaccinationDto) dto: CreateVaccinationDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.vaccinationsService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID de la vaccination' })
  @Put('vaccinations/:id')
  update(
    @Param('id') id: string,
    @ValidBody(CreateVaccinationDto, { partial: true }) dto: Partial<CreateVaccinationDto>,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.vaccinationsService.update(id, dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la vaccination' })
  @Delete('vaccinations/:id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.vaccinationsService.remove(id, requireFermeId(req.user));
  }
}
