import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Depense } from './depense.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateDepenseDto } from './dto/create-depense.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class FinancesService {
  constructor(
    @InjectModel(Depense)
    private readonly depenseModel: typeof Depense,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
  ) {}

  private async assertCycleInFerme(cycleId: string, fermeId: string): Promise<void> {
    const cycle = await this.cycleModel.findByPk(cycleId, {
      attributes: ['id', 'ferme_id'],
    });
    assertFermeOwned(cycle, fermeId, 'Cycle', cycleId);
  }

  async findByCycle(cycleId: string, fermeId: string) {
    await this.assertCycleInFerme(cycleId, fermeId);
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

  async findOne(id: string, fermeId: string) {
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
    await this.assertCycleInFerme(depense.cycle_id, fermeId);
    return depense;
  }

  async create(dto: CreateDepenseDto, userId: string, fermeId: string) {
    await this.assertCycleInFerme(dto.cycle_id, fermeId);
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

  async update(id: string, dto: Partial<CreateDepenseDto>, userId: string, fermeId: string) {
    const depense = await this.findOne(id, fermeId);
    if (dto.cycle_id && dto.cycle_id !== depense.cycle_id) {
      await this.assertCycleInFerme(dto.cycle_id, fermeId);
    }
    // Allowlist explicite : jamais de ferme_id, id ou updated_by depuis le DTO.
    const payload: Record<string, unknown> = { updated_by: userId || null };
    const champsModifiables = ['cycle_id', 'categorie', 'montant', 'date', 'description'] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    await depense.update(payload);
    return depense;
  }

  async remove(id: string, fermeId: string) {
    const depense = await this.depenseModel.findByPk(id);
    if (!depense) {
      throw new NotFoundException(`Dépense #${id} non trouvée`);
    }
    await this.assertCycleInFerme(depense.cycle_id, fermeId);
    await depense.destroy();
    return { message: 'Dépense supprimée' };
  }
}
