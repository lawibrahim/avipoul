import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ThrottlerModule } from '@nestjs/throttler';
import { Ferme } from '../fermes/ferme.entity.js';
import { User } from '../auth/user.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { Vente } from '../ventes/vente.entity.js';
import { ProduitVeterinaire } from '../stocks/produit-veterinaire.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { Alerte } from '../alertes/alerte.entity.js';
import { Depense } from '../finances/depense.entity.js';
import { SupportAuditLog } from './support-audit-log.entity.js';
import { SuperadminService } from './superadmin.service.js';
import { SuperadminController } from './superadmin.controller.js';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Ferme,
      User,
      SupportAuditLog,
      Cycle,
      Vente,
      ProduitVeterinaire,
      MouvementStock,
      Alerte,
      Depense,
    ]),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 20,
      },
    ]),
  ],
  controllers: [SuperadminController],
  providers: [SuperadminService],
  exports: [SuperadminService],
})
export class SuperadminModule {}
