import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { ParametragesService } from './parametrages.service.js';
import { UpdateParametrageDto } from './dto/update-parametrage.dto.js';

@Controller('parametrages')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ParametragesController {
  constructor(@Inject(ParametragesService) private readonly parametragesService: ParametragesService) {}

  @Roles('admin', 'comptable', 'employe')
  @Get('current')
  getCurrent() {
    return this.parametragesService.getActif();
  }

  @Roles('admin', 'comptable', 'employe')
  @Get()
  getActif() {
    return this.parametragesService.getActif();
  }

  @Roles('admin')
  @Put('current')
  updateCurrent(
    @Body() dto: UpdateParametrageDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.parametragesService.updateCurrent(dto, req.user.id);
  }

  @Roles('admin')
  @Post()
  create(@Req() req: { user: { id: string } }) {
    return this.parametragesService.create(req.user.id);
  }

  @Roles('admin')
  @ApiParam({ name: 'id', description: 'ID du parametrage' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateParametrageDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.parametragesService.update(id, dto, req.user.id);
  }
}
