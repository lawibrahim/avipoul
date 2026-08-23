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
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ProduitsVeterinairesService } from './produits-veterinaires.service.js';
import { CreateProduitVeterinaireDto } from './dto/create-produit-veterinaire.dto.js';

@Controller('produits-veterinaires')
@UseGuards(JwtAuthGuard)
export class ProduitsVeterinairesController {
  constructor(
    @Inject(ProduitsVeterinairesService)
    private readonly produitsService: ProduitsVeterinairesService,
  ) {}

  @Get()
  findAll(@Query('cycle_id') cycleId?: string) {
    return this.produitsService.findAll(cycleId);
  }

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

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: Partial<CreateProduitVeterinaireDto>) {
    return this.produitsService.update(id, dto);
  }

  @Post(':id/utiliser')
  utiliserStock(
    @Param('id') id: string,
    @Body('quantite') quantite: number,
  ) {
    return this.produitsService.utiliserStock(id, quantite);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.produitsService.remove(id);
  }
}
