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
import { StocksService } from './stocks.service.js';
import { CreateMouvementDto } from './dto/create-mouvement.dto.js';
import { TransfertStockDto } from './dto/transfert-stock.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class StocksController {
  constructor(@Inject(StocksService) private readonly stocksService: StocksService) {}

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/stocks')
  findByCycle(
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.stocksService.findByCycle(cycleId, requireFermeId(req.user));
  }

  @Post('stocks')
  create(
    @ValidBody(CreateMouvementDto) dto: CreateMouvementDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.stocksService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @Post('stocks/transfert')
  transfert(
    @ValidBody(TransfertStockDto) dto: TransfertStockDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.stocksService.transfert(dto, req.user.id, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du stock' })
  @Get('stocks/:id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.stocksService.findOne(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du stock' })
  @Delete('stocks/:id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.stocksService.remove(id, requireFermeId(req.user));
  }
}
