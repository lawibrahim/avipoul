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

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class SanteController {
  constructor(@Inject(SanteService) private readonly santeService: SanteService) {}

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/mortalites')
  findByCycle(@Param('cycleId') cycleId: string) {
    return this.santeService.findByCycle(cycleId);
  }

  @Post('mortalites')
  create(
    @Body() dto: CreateMortaliteDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.santeService.create(dto, req.user.id);
  }

  @ApiParam({ name: 'id', description: 'ID de la mortalite' })
  @Get('mortalites/:id')
  findOne(@Param('id') id: string) {
    return this.santeService.findOne(id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la mortalite' })
  @Delete('mortalites/:id')
  remove(@Param('id') id: string) {
    return this.santeService.remove(id);
  }
}
