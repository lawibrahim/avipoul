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
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('parametrages')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ParametragesController {
  constructor(@Inject(ParametragesService) private readonly parametragesService: ParametragesService) {}

  @Roles('admin', 'comptable', 'employe')
  @Get('current')
  getCurrent(@Req() req: { user: AuthenticatedUser }) {
    return this.parametragesService.getActif(requireFermeId(req.user));
  }

  @Roles('admin', 'comptable', 'employe')
  @Get()
  getActif(@Req() req: { user: AuthenticatedUser }) {
    return this.parametragesService.getActif(requireFermeId(req.user));
  }

  @Roles('admin')
  @Put('current')
  updateCurrent(
    @ValidBody(UpdateParametrageDto) dto: UpdateParametrageDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.parametragesService.updateCurrent(
      dto,
      req.user.id,
      requireFermeId(req.user),
    );
  }

  @Roles('admin')
  @Post()
  create(@Req() req: { user: AuthenticatedUser }) {
    return this.parametragesService.create(req.user.id, requireFermeId(req.user));
  }

  @Roles('admin')
  @ApiParam({ name: 'id', description: 'ID du parametrage' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @ValidBody(UpdateParametrageDto) dto: UpdateParametrageDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.parametragesService.update(id, dto, req.user.id, requireFermeId(req.user));
  }
}
