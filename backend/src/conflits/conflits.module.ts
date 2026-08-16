import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Conflit } from './conflit.entity.js';
import { ConflitsService } from './conflits.service.js';
import { ConflitsController } from './conflits.controller.js';

@Module({
  imports: [SequelizeModule.forFeature([Conflit])],
  controllers: [ConflitsController],
  providers: [ConflitsService],
  exports: [ConflitsService],
})
export class ConflitsModule {}
