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
import { RisquesService } from './risques.service.js';
import { CreateRisqueDto } from './dto/create-risque.dto.js';
import { UpdateRisqueDto } from './dto/update-risque.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('risques')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RisquesController {
  constructor(@Inject(RisquesService) private readonly risquesService: RisquesService) {}

  @Get()
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.risquesService.findAll(requireFermeId(req.user));
  }

  @Get('actifs')
  findActifs(@Req() req: { user: AuthenticatedUser }) {
    return this.risquesService.findActifs(requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du risque' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.risquesService.findOne(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @Post()
  create(
    @ValidBody(CreateRisqueDto) dto: CreateRisqueDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.risquesService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du risque' })
  @Put(':id')
  update(
    @Param('id') id: string,
    @ValidBody(UpdateRisqueDto) dto: UpdateRisqueDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.risquesService.update(id, dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du risque' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.risquesService.remove(id, requireFermeId(req.user));
  }
}
