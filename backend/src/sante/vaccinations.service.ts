import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Vaccination } from './vaccination.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateVaccinationDto } from './dto/create-vaccination.dto.js';
import { ProduitVeterinaire } from '../stocks/produit-veterinaire.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class VaccinationsService {
  constructor(
    @InjectModel(Vaccination)
    private readonly vaccinationModel: typeof Vaccination,
    @InjectModel(ProduitVeterinaire)
    private readonly produitModel: typeof ProduitVeterinaire,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
  ) {}

  private async assertCycleInFerme(cycleId: string, fermeId: string): Promise<void> {
    const cycle = await this.cycleModel.findByPk(cycleId, {
      attributes: ['id', 'ferme_id'],
    });
    assertFermeOwned(cycle, fermeId, 'Cycle', cycleId);
  }

  private async cycleIds(fermeId: string): Promise<string[]> {
    const cycles = await this.cycleModel.findAll({
      attributes: ['id'],
      where: { ferme_id: fermeId },
    });
    return cycles.map((cycle) => cycle.id);
  }

  async findAll(fermeId: string) {
    const cycleIds = await this.cycleIds(fermeId);
    if (cycleIds.length === 0) {
      return [];
    }
    return this.vaccinationModel.findAll({
      where: { cycle_id: { [Op.in]: cycleIds } },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
      order: [['date_prevue', 'ASC']],
    });
  }

  async findByCycle(cycleId: string, fermeId: string) {
    await this.assertCycleInFerme(cycleId, fermeId);
    return this.vaccinationModel.findAll({
      where: { cycle_id: cycleId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
      order: [['date_prevue', 'ASC']],
    });
  }

  async findOne(id: string, fermeId: string) {
    const vaccination = await this.vaccinationModel.findByPk(id, {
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
    if (!vaccination) {
      throw new NotFoundException(`Vaccination #${id} non trouvée`);
    }
    await this.assertCycleInFerme(vaccination.cycle_id, fermeId);
    return vaccination;
  }

  /** Une quantite utilisee est toujours un nombre fini strictement positif. */
  private assertQuantiteUtilisee(value: unknown): number {
    const quantite = Number(value);
    if (!Number.isFinite(quantite) || quantite <= 0) {
      throw new BadRequestException(
        'La quantité utilisée doit être un nombre strictement positif',
      );
    }
    return quantite;
  }

  async create(dto: CreateVaccinationDto, userId: string, fermeId: string) {
    await this.assertCycleInFerme(dto.cycle_id, fermeId);
    if (dto.produit_id) {
      const produit = await this.produitModel.findByPk(dto.produit_id);
      assertFermeOwned(produit, fermeId, 'Produit', dto.produit_id);
    }
    // Validee des qu'elle est fournie, meme sans realisation ni deduction.
    if (dto.quantite_utilisee !== undefined && dto.quantite_utilisee !== null) {
      this.assertQuantiteUtilisee(dto.quantite_utilisee);
    }
    return this.vaccinationModel.create({
      id: dto.id,
      cycle_id: dto.cycle_id,
      produit_id: dto.produit_id || null,
      produit: dto.produit,
      date_prevue: dto.date_prevue,
      date_realisee: dto.date_realisee || null,
      quantite_utilisee: dto.quantite_utilisee ?? null,
      rappel: dto.rappel ?? false,
      notes: dto.notes || null,
      created_by: userId || null,
    });
  }

  async update(id: string, dto: Partial<CreateVaccinationDto>, userId: string, fermeId: string) {
    const vaccination = await this.findOne(id, fermeId);

    if (dto.cycle_id && dto.cycle_id !== vaccination.cycle_id) {
      await this.assertCycleInFerme(dto.cycle_id, fermeId);
    }
    if (dto.produit_id) {
      const produit = await this.produitModel.findByPk(dto.produit_id);
      assertFermeOwned(produit, fermeId, 'Produit', dto.produit_id);
    }

    const wasRealized = vaccination.date_realisee !== null;
    const isBeingRealized = dto.date_realisee && !wasRealized;

    // Validee des qu'elle est fournie, pas seulement lors d'une realisation.
    if (dto.quantite_utilisee !== undefined && dto.quantite_utilisee !== null) {
      this.assertQuantiteUtilisee(dto.quantite_utilisee);
    }

    if (isBeingRealized && dto.produit_id && dto.quantite_utilisee !== undefined) {
      const quantite = this.assertQuantiteUtilisee(dto.quantite_utilisee);
      const produit = await this.produitModel.findByPk(dto.produit_id);
      if (!produit) throw new NotFoundException(`Produit #${dto.produit_id} non trouvé`);
      assertFermeOwned(produit, fermeId, 'Produit', dto.produit_id);
      if (produit.quantite_stock < quantite) {
        throw new BadRequestException(`Stock insuffisant. Disponible : ${produit.quantite_stock}`);
      }
      await produit.update({ quantite_stock: produit.quantite_stock - quantite });
    }

    // Allowlist explicite : jamais de ferme_id, created_by ou updated_by depuis le DTO.
    const payload: Record<string, unknown> = { updated_by: userId || null };
    const champsModifiables = [
      'cycle_id',
      'produit_id',
      'produit',
      'date_prevue',
      'date_realisee',
      'quantite_utilisee',
      'rappel',
      'notes',
    ] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    await vaccination.update(payload);
    return vaccination;
  }

  async remove(id: string, fermeId: string) {
    const vaccination = await this.findOne(id, fermeId);
    await vaccination.destroy();
    return { message: 'Vaccination supprimée' };
  }
}
