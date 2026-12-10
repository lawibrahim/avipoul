import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { Roles } from './roles.decorator.js';
import { AuthService } from './auth.service.js';
import { CreateUtilisateurDto } from './dto/create-utilisateur.dto.js';
import { UpdateUtilisateurDto } from './dto/update-utilisateur.dto.js';

@Controller('utilisateurs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class UtilisateursController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Get()
  findAll() {
    return this.authService.findAll();
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.authService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateUtilisateurDto) {
    return this.authService.register(dto, dto.role);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateUtilisateurDto) {
    return this.authService.update(id, dto);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Patch(':id/toggle-actif')
  toggleActif(@Param('id') id: string) {
    return this.authService.toggleActif(id);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.authService.remove(id);
  }
}
