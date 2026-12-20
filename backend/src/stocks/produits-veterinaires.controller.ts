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
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('produits-veterinaires')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class ProduitsVeterinairesController {
  constructor(
    @Inject(ProduitsVeterinairesService)
    private readonly produitsService: ProduitsVeterinairesService,
  ) {}

  @Get()
  findAll(
    @Query('cycle_id') cycleId: string | undefined,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.produitsService.findAll(cycleId, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.produitsService.findOne(id, requireFermeId(req.user));
  }

  @Post()
  create(
    @ValidBody(CreateProduitVeterinaireDto) dto: CreateProduitVeterinaireDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.produitsService.create(dto, req.user.id, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Put(':id')
  update(
    @Param('id') id: string,
    @ValidBody(CreateProduitVeterinaireDto, { partial: true }) dto: Partial<CreateProduitVeterinaireDto>,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.produitsService.update(id, dto, requireFermeId(req.user));
  }

  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Post(':id/utiliser')
  utiliserStock(
    @Param('id') id: string,
    @Body('quantite') quantite: unknown,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.produitsService.utiliserStock(id, quantite, requireFermeId(req.user));
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du produit' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: { user: AuthenticatedUser }) {
    return this.produitsService.remove(id, requireFermeId(req.user));
  }
}
