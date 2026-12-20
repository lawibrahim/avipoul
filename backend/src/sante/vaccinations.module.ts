import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Vaccination } from './vaccination.entity.js';
import { VaccinationsService } from './vaccinations.service.js';
import { VaccinationsController } from './vaccinations.controller.js';
import { ProduitVeterinaire } from '../stocks/produit-veterinaire.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';

@Module({
  imports: [SequelizeModule.forFeature([Vaccination, ProduitVeterinaire, Cycle])],
  controllers: [VaccinationsController],
  providers: [VaccinationsService],
  exports: [VaccinationsService],
})
export class VaccinationsModule {}
