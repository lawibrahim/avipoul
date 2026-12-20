import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { Roles } from './roles.decorator.js';
import { AuthService } from './auth.service.js';
import { CreateUtilisateurDto } from './dto/create-utilisateur.dto.js';
import { UpdateUtilisateurDto } from './dto/update-utilisateur.dto.js';
import type { AuthenticatedUser } from './authenticated-user.js';
import { ValidBody } from '../common/valid-body.decorator.js';

/**
 * Gestion des comptes d'une ferme par son admin.
 * Toute operation est limitee a la ferme de l'admin connecte (AuthService).
 */
@Controller('utilisateurs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class UtilisateursController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Get()
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.authService.findAll(req.user);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.authService.findOne(id, req.user);
  }

  @Post()
  create(@ValidBody(CreateUtilisateurDto) dto: CreateUtilisateurDto, @Req() req: { user: AuthenticatedUser }) {
    return this.authService.createUtilisateur(dto, req.user);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @ValidBody(UpdateUtilisateurDto) dto: UpdateUtilisateurDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.authService.update(id, dto, req.user);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Patch(':id/toggle-actif')
  toggleActif(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.authService.toggleActif(id, req.user);
  }

  @ApiParam({ name: 'id', description: "ID de l'utilisateur" })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.authService.remove(id, req.user);
  }
}
