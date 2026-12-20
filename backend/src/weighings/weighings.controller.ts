import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { WeighingsService } from './weighings.service.js';
import { CreatePeseeDto } from './dto/create-pesee.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('cycles/:cycleId/pesees')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WeighingsController {
  constructor(private readonly weighingsService: WeighingsService) {}

  @Get()
  async findByCycle(
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.weighingsService.assertCycleInFerme(cycleId, requireFermeId(req.user));
    return this.weighingsService.findByCycle(cycleId);
  }

  @Roles('admin', 'comptable')
  @Post()
  async upsert(
    @Param('cycleId') cycleId: string,
    @ValidBody(CreatePeseeDto) dto: CreatePeseeDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.weighingsService.assertCycleInFerme(cycleId, requireFermeId(req.user));
    return this.weighingsService.upsert(cycleId, dto);
  }

  @Roles('admin', 'comptable')
  @Delete(':semaine')
  async remove(
    @Param('cycleId') cycleId: string,
    @Param('semaine') semaine: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.weighingsService.assertCycleInFerme(cycleId, requireFermeId(req.user));
    return this.weighingsService.remove(cycleId, parseInt(semaine, 10));
  }
}
