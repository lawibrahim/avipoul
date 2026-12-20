import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Mortalite } from './mortalite.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateMortaliteDto } from './dto/create-mortalite.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class SanteService {
  constructor(
    @InjectModel(Mortalite)
    private readonly mortaliteModel: typeof Mortalite,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
  ) {}

  private async assertCycleInFerme(cycleId: string, fermeId: string): Promise<Cycle> {
    const cycle = await this.cycleModel.findByPk(cycleId, {
      attributes: ['id', 'ferme_id', 'effectif_initial'],
    });
    return assertFermeOwned(cycle, fermeId, 'Cycle', cycleId);
  }

  async findByCycle(cycleId: string, fermeId: string) {
    const cycle = await this.assertCycleInFerme(cycleId, fermeId);

    const mortalites = await this.mortaliteModel.findAll({
      where: { cycle_id: cycleId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
      order: [['date', 'DESC']],
    });

    const mortaliteCumulee = mortalites.reduce(
      (sum, m) => sum + m.nombre,
      0,
    );
    const effectifVivant = cycle.effectif_initial - mortaliteCumulee;
    const tauxMortalite =
      cycle.effectif_initial > 0
        ? parseFloat(
            ((mortaliteCumulee / cycle.effectif_initial) * 100).toFixed(2),
          )
        : 0;

    return {
      mortalites,
      resume: {
        effectif_initial: cycle.effectif_initial,
        mortalite_cumulee: mortaliteCumulee,
        effectif_vivant: effectifVivant,
        taux_mortalite_pct: tauxMortalite,
      },
    };
  }

  async findOne(id: string, fermeId: string) {
    const mortalite = await this.mortaliteModel.findByPk(id, {
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
    });
    if (!mortalite) {
      throw new NotFoundException(`Mortalité #${id} non trouvée`);
    }
    await this.assertCycleInFerme(mortalite.cycle_id, fermeId);
    return mortalite;
  }

  async create(dto: CreateMortaliteDto, userId: string, fermeId: string) {
    await this.assertCycleInFerme(dto.cycle_id, fermeId);
    return this.mortaliteModel.create({
      id: dto.id,
      cycle_id: dto.cycle_id,
      date: dto.date,
      nombre: dto.nombre,
      cause: dto.cause || null,
      created_by: userId || null,
      created_at: new Date(),
    });
  }

  async remove(id: string, fermeId: string) {
    const mortalite = await this.mortaliteModel.findByPk(id);
    if (!mortalite) {
      throw new NotFoundException(`Mortalité #${id} non trouvée`);
    }
    await this.assertCycleInFerme(mortalite.cycle_id, fermeId);
    await mortalite.destroy();
    return { message: 'Entrée de mortalité supprimée' };
  }
}
