import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Device } from './device.entity.js';
import { SyncController } from './sync.controller.js';
import { SyncService } from './sync.service.js';
import { User } from '../auth/user.entity.js';
import { Vente } from '../ventes/vente.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { Mortalite } from '../sante/mortalite.entity.js';
import { Depense } from '../finances/depense.entity.js';
import { Vaccination } from '../sante/vaccination.entity.js';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Device,
      User,
      Vente,
      MouvementStock,
      Mortalite,
      Depense,
      Vaccination,
    ]),
  ],
  controllers: [SyncController],
  providers: [SyncService],
  exports: [SyncService],
})
export class SyncModule {}
