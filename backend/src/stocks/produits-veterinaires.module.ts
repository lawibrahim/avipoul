import { Global, Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProduitVeterinaire } from './produit-veterinaire.entity.js';
import { ProduitsVeterinairesService } from './produits-veterinaires.service.js';
import { ProduitsVeterinairesController } from './produits-veterinaires.controller.js';
import { Cycle } from '../cycles/cycle.entity.js';

@Global()
@Module({
  imports: [SequelizeModule.forFeature([ProduitVeterinaire, Cycle])],
  controllers: [ProduitsVeterinairesController],
  providers: [ProduitsVeterinairesService],
  exports: [ProduitsVeterinairesService, SequelizeModule],
})
export class ProduitsVeterinairesModule {}
