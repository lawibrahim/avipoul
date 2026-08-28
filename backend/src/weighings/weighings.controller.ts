import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { WeighingsService } from './weighings.service.js';
import { CreatePeseeDto } from './dto/create-pesee.dto.js';

@Controller('cycles/:cycleId/pesees')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WeighingsController {
  constructor(private readonly weighingsService: WeighingsService) {}

  @Get()
  findByCycle(@Param('cycleId') cycleId: string) {
    return this.weighingsService.findByCycle(cycleId);
  }

  @Roles('admin', 'comptable')
  @Post()
  upsert(
    @Param('cycleId') cycleId: string,
    @Body() dto: CreatePeseeDto,
  ) {
    return this.weighingsService.upsert(cycleId, dto);
  }

  @Roles('admin', 'comptable')
  @Delete(':semaine')
  remove(
    @Param('cycleId') cycleId: string,
    @Param('semaine') semaine: string,
  ) {
    return this.weighingsService.remove(cycleId, parseInt(semaine, 10));
  }
}
