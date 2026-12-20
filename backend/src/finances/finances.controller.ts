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
import { FinancesService } from './finances.service.js';
import { CreateDepenseDto } from './dto/create-depense.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class FinancesController {
  constructor(@Inject(FinancesService) private readonly financesService: FinancesService) {}

  @Roles('admin', 'comptable', 'employe')
  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/depenses')
  findByCycle(
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.financesService.findByCycle(cycleId, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la depense' })
  @Get('depenses/:id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.financesService.findOne(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @Post('depenses')
  create(
    @ValidBody(CreateDepenseDto) dto: CreateDepenseDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.financesService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la depense' })
  @Put('depenses/:id')
  update(
    @Param('id') id: string,
    @ValidBody(CreateDepenseDto, { partial: true }) dto: Partial<CreateDepenseDto>,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.financesService.update(id, dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la depense' })
  @Delete('depenses/:id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.financesService.remove(id, requireFermeId(req.user));
  }
}
