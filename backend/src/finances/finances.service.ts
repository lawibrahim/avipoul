import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Depense } from './depense.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateDepenseDto } from './dto/create-depense.dto.js';

@Injectable()
export class FinancesService {
  constructor(
    @InjectModel(Depense)
    private readonly depenseModel: typeof Depense,
  ) {}

  async findByCycle(cycleId: string) {
    return this.depenseModel.findAll({
      where: { cycle_id: cycleId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
        {
          model: User,
          as: 'updatedBy',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
      order: [['date', 'DESC']],
    });
  }

  async findOne(id: string) {
    const depense = await this.depenseModel.findByPk(id, {
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
        {
          model: User,
          as: 'updatedBy',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
    });
    if (!depense) {
      throw new NotFoundException(`Dépense #${id} non trouvée`);
    }
    return depense;
  }

  async create(dto: CreateDepenseDto, userId?: string) {
    return this.depenseModel.create({
      id: dto.id,
      cycle_id: dto.cycle_id,
      categorie: dto.categorie,
      montant: dto.montant,
      date: dto.date,
      description: dto.description || null,
      created_by: userId || null,
    });
  }

  async update(id: string, dto: Partial<CreateDepenseDto>, userId?: string) {
    const depense = await this.findOne(id);
    await depense.update({ ...dto, updated_by: userId || null });
    return depense;
  }

  async remove(id: string) {
    const depense = await this.depenseModel.findByPk(id);
    if (!depense) {
      throw new NotFoundException(`Dépense #${id} non trouvée`);
    }
    await depense.destroy();
    return { message: 'Dépense supprimée' };
  }
}
