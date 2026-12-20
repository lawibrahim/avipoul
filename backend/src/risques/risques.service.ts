import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Risque } from './risque.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateRisqueDto } from './dto/create-risque.dto.js';
import { UpdateRisqueDto } from './dto/update-risque.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class RisquesService {
  constructor(
    @InjectModel(Risque)
    private readonly risqueModel: typeof Risque,
  ) {}

  async findAll(fermeId: string) {
    return this.risqueModel.findAll({
      where: { ferme_id: fermeId },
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
      order: [['created_at', 'DESC']],
    });
  }

  async findActifs(fermeId: string) {
    return this.risqueModel.findAll({
      where: { actif: true, ferme_id: fermeId },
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
      order: [['created_at', 'DESC']],
    });
  }

  async findOne(id: string, fermeId: string) {
    const risque = await this.risqueModel.findByPk(id, {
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
    if (!risque) throw new NotFoundException(`Risque #${id} non trouvé`);
    return assertFermeOwned(risque, fermeId, 'Risque', id);
  }

  async create(dto: CreateRisqueDto, userId: string, fermeId: string) {
    return this.risqueModel.create({
      ...dto,
      ferme_id: fermeId,
      created_by: userId || null,
    });
  }

  async update(id: string, dto: UpdateRisqueDto, userId: string, fermeId: string) {
    const risque = await this.findOne(id, fermeId);
    // Allowlist explicite : jamais de ferme_id, created_by ou updated_by depuis le DTO.
    const payload: Record<string, unknown> = { updated_by: userId || null };
    const champsModifiables = ['categorie', 'description', 'mesure_preventive', 'seuil_alerte', 'actif'] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    await risque.update(payload);
    return risque;
  }

  async remove(id: string, fermeId: string) {
    const risque = await this.findOne(id, fermeId);
    await risque.destroy();
    return { message: 'Risque supprimé' };
  }
}
