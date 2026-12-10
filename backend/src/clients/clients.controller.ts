import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { ClientsService } from './clients.service.js';
import { CreateClientDto } from './dto/create-client.dto.js';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClientsController {
  constructor(@Inject(ClientsService) private readonly clientsService: ClientsService) {}

  @Roles('admin', 'comptable', 'employe')
  @Get()
  findAll() {
    return this.clientsService.findAll();
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.clientsService.findOne(id);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Get(':id/ventes')
  getVentesByClient(@Param('id') id: string) {
    return this.clientsService.getVentesByClient(id);
  }

  @Roles('admin', 'comptable')
  @Post()
  create(@Body() dto: CreateClientDto) {
    return this.clientsService.create(dto);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: Partial<CreateClientDto>) {
    return this.clientsService.update(id, dto);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du client' })
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.clientsService.remove(id);
  }
}
