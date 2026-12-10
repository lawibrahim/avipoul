import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { ProduitsVeterinairesService } from './produits-veterinaires.service.js';
import { CreateProduitVeterinaireDto } from './dto/create-produit-veterinaire.dto.js';

@Controller('produits-veterinaires')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class ProduitsVeterinairesController {
  constructor(
    @Inject(ProduitsVeterinairesService)
    private readonly produitsService: ProduitsVeterinairesService,
  ) {}

  @Get()
  findAll(@Query('cycle_id') cycleId?: string) {
    return this.produitsService.findAll(cycleId);
  }

  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.produitsService.findOne(id);
  }

  @Post()
  create(
    @Body() dto: CreateProduitVeterinaireDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.produitsService.create(dto, req.user.id);
  }

  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: Partial<CreateProduitVeterinaireDto>) {
    return this.produitsService.update(id, dto);
  }

  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Post(':id/utiliser')
  utiliserStock(
    @Param('id') id: string,
    @Body('quantite') quantite: number,
  ) {
    return this.produitsService.utiliserStock(id, quantite);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.produitsService.remove(id);
  }
}
