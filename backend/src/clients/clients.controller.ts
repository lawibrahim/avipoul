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
import { ClientsService } from './clients.service.js';
import { CreateClientDto } from './dto/create-client.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClientsController {
  constructor(@Inject(ClientsService) private readonly clientsService: ClientsService) {}

  @Roles('admin', 'comptable', 'employe')
  @Get()
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.clientsService.findAll(requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.clientsService.findOne(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Get(':id/ventes')
  getVentesByClient(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.clientsService.getVentesByClient(id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @Post()
  create(@ValidBody(CreateClientDto) dto: CreateClientDto, @Req() req: { user: AuthenticatedUser }) {
    return this.clientsService.create(dto, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Put(':id')
  update(
    @Param('id') id: string,
    @ValidBody(CreateClientDto, { partial: true }) dto: Partial<CreateClientDto>,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.clientsService.update(id, dto, req.user.id, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.clientsService.remove(id, requireFermeId(req.user));
  }
}
