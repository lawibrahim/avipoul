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

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class VaccinationsController {
  constructor(
    @Inject(VaccinationsService)
    private readonly vaccinationsService: VaccinationsService,
  ) {}

  @Get('vaccinations')
  findAll() {
    return this.vaccinationsService.findAll();
  }

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/vaccinations')
  findByCycle(@Param('cycleId') cycleId: string) {
    return this.vaccinationsService.findByCycle(cycleId);
  }

  @ApiParam({ name: 'id', description: 'ID de la vaccination' })
  @Get('vaccinations/:id')
  findOne(@Param('id') id: string) {
    return this.vaccinationsService.findOne(id);
  }

  @Post('vaccinations')
  create(
    @Body() dto: CreateVaccinationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.vaccinationsService.create(dto, req.user.id);
  }

  @ApiParam({ name: 'id', description: 'ID de la vaccination' })
  @Put('vaccinations/:id')
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateVaccinationDto>,
    @Req() req: { user: { id: string } },
  ) {
    return this.vaccinationsService.update(id, dto, req.user.id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la vaccination' })
  @Delete('vaccinations/:id')
  remove(@Param('id') id: string) {
    return this.vaccinationsService.remove(id);
  }
}
