import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { PeseeHebdo } from './pesee-hebdo.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { Mortalite } from '../sante/mortalite.entity.js';
import { CreatePeseeDto } from './dto/create-pesee.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class WeighingsService {
  constructor(
    @InjectModel(PeseeHebdo)
    private readonly peseeModel: typeof PeseeHebdo,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
    @InjectModel(MouvementStock)
    private readonly mouvementStockModel: typeof MouvementStock,
    @InjectModel(Mortalite)
    private readonly mortaliteModel: typeof Mortalite,
  ) {}

  /** Verifie que le cycle parent appartient a la ferme ; 404 sinon. */
  async assertCycleInFerme(cycleId: string, fermeId: string): Promise<void> {
    const cycle = await this.cycleModel.findByPk(cycleId, {
      attributes: ['id', 'ferme_id'],
    });
    assertFermeOwned(cycle, fermeId, 'Cycle', cycleId);
  }

  async findByCycle(cycleId: string): Promise<PeseeHebdo[]> {
    return this.peseeModel.findAll({
      where: { cycle_id: cycleId },
      order: [['semaine', 'ASC']],
    });
  }

  async upsert(cycleId: string, dto: CreatePeseeDto): Promise<PeseeHebdo> {
    const [pesee, created] = await this.peseeModel.findOrCreate({
      where: { cycle_id: cycleId, semaine: dto.semaine },
      defaults: {
        cycle_id: cycleId,
        semaine: dto.semaine,
        poids_moyen_kg: dto.poids_moyen_kg,
        date_pesee: dto.date_pesee,
      },
    });

    if (!created) {
      await pesee.update({
        poids_moyen_kg: dto.poids_moyen_kg,
        date_pesee: dto.date_pesee,
      });
    }

    return pesee;
  }

  async remove(cycleId: string, semaine: number): Promise<void> {
    const deleted = await this.peseeModel.destroy({
      where: { cycle_id: cycleId, semaine },
    });
    if (deleted === 0) {
      throw new NotFoundException(`Pesée S${semaine} non trouvée pour ce cycle`);
    }
  }

  async computeEvolutionHebdo(cycleId: string) {
    const cycle = await this.cycleModel.findByPk(cycleId);
    if (!cycle) {
      throw new NotFoundException(`Cycle #${cycleId} non trouvé`);
    }

    const pesees = await this.findByCycle(cycleId);
    const peseesMap = new Map(pesees.map((p) => [p.semaine, p]));

    const effectifInitial = Number(cycle.effectif_initial) || 0;
    const poidsInitialG = Number(cycle.poids_initial_g) || 40;

    // Get all aliment sorties for this cycle
    const alimentSorties = await this.mouvementStockModel.findAll({
      where: { cycle_id: cycleId, type_stock: 'aliment', sens: 'sortie' },
      attributes: ['quantite', 'date'],
      order: [['date', 'ASC']],
      raw: true,
    });

    // Anchor weeks on the first aliment distribution date, falling back
    // to date_reception when no stock movements exist yet.
    const firstAlimentDate =
      alimentSorties.length > 0 && alimentSorties[0]?.date
        ? new Date(alimentSorties[0].date as unknown as string)
        : new Date(cycle.date_reception);
    const dateReception = firstAlimentDate;

    // Get all mortalites for this cycle
    const mortalites = await this.mortaliteModel.findAll({
      where: { cycle_id: cycleId },
      attributes: ['nombre', 'date'],
      raw: true,
    });

    // Build cumulative mortality by day
    const mortsByDay = new Map<string, number>();
    for (const m of mortalites) {
      const d = m.date as unknown as string;
      mortsByDay.set(d, (mortsByDay.get(d) || 0) + (m.nombre as number));
    }

    // Max weeks to compute (up to 6)
    const maxWeeks = 6;
    const evolution: {
      semaine: number;
      aliment_kg: number | null;
      poids_moyen_kg: number | null;
      ic: number | null;
    }[] = [];

    let effectifPrec = effectifInitial;
    let poidsPrecKg = (poidsInitialG * effectifInitial) / 1000;

    for (let s = 1; s <= maxWeeks; s++) {
      const dayStart = (s - 1) * 7;
      const dayEnd = s * 7 - 1;

      // Sum aliment distributed this week
      const weekAliment = alimentSorties
        .filter((a) => {
          const d = new Date(a.date as unknown as string);
          const dayOffset = Math.floor(
            (d.getTime() - dateReception.getTime()) / 86400000,
          );
          return dayOffset >= dayStart && dayOffset <= dayEnd;
        })
        .reduce((sum, a) => sum + Number(a.quantite || 0), 0);

      // Compute surviving effectif at end of this week
      let effectifS = effectifPrec;
      for (let d = dayStart; d <= dayEnd; d++) {
        const dateStr = new Date(
          dateReception.getTime() + d * 86400000,
        )
          .toISOString()
          .slice(0, 10);
        const morts = mortsByDay.get(dateStr) || 0;
        effectifS -= morts;
      }
      effectifS = Math.max(effectifS, 0);

      const pesee = peseesMap.get(s);
      const poidsMoyenKg = pesee ? Number(pesee.poids_moyen_kg) : null;

      // Compute IC
      let ic: number | null = null;
      if (poidsMoyenKg !== null && weekAliment > 0) {
        const poidsVifS = poidsMoyenKg * effectifS;
        const gain = poidsVifS - poidsPrecKg;
        if (gain > 0) {
          ic = parseFloat((weekAliment / gain).toFixed(2));
        }
      }

      evolution.push({
        semaine: s,
        aliment_kg: weekAliment > 0 ? parseFloat(weekAliment.toFixed(2)) : null,
        poids_moyen_kg: poidsMoyenKg,
        ic,
      });

      // Update for next iteration
      effectifPrec = effectifS;
      if (poidsMoyenKg !== null) {
        poidsPrecKg = poidsMoyenKg * effectifS;
      }
    }

    return evolution;
  }
}
