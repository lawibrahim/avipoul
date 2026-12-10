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

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class StocksController {
  constructor(@Inject(StocksService) private readonly stocksService: StocksService) {}

  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('cycles/:cycleId/stocks')
  findByCycle(@Param('cycleId') cycleId: string) {
    return this.stocksService.findByCycle(cycleId);
  }

  @Post('stocks')
  create(
    @Body() dto: CreateMouvementDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.stocksService.create(dto, req.user.id);
  }

  @Post('stocks/transfert')
  transfert(
    @Body() dto: TransfertStockDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.stocksService.transfert(dto, req.user.id);
  }

  @ApiParam({ name: 'id', description: 'ID du stock' })
  @Get('stocks/:id')
  findOne(@Param('id') id: string) {
    return this.stocksService.findOne(id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du stock' })
  @Delete('stocks/:id')
  remove(@Param('id') id: string) {
    return this.stocksService.remove(id);
  }
}
