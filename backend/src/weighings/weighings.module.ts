import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { PeseeHebdo } from './pesee-hebdo.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { Mortalite } from '../sante/mortalite.entity.js';
import { WeighingsService } from './weighings.service.js';

@Module({
  imports: [SequelizeModule.forFeature([PeseeHebdo, Cycle, MouvementStock, Mortalite])],
  providers: [WeighingsService],
  exports: [WeighingsService],
})
export class WeighingsModule {}
