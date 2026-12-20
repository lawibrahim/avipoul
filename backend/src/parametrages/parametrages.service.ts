import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Parametrage } from './parametrage.entity.js';
import { User } from '../auth/user.entity.js';
import { UpdateParametrageDto } from './dto/update-parametrage.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class ParametragesService {
  constructor(
    @InjectModel(Parametrage)
    private readonly parametrageModel: typeof Parametrage,
  ) {}

  async getActif(fermeId: string) {
    const param = await this.parametrageModel.findOne({
      where: { actif: true, ferme_id: fermeId },
      order: [['created_at', 'DESC']],
      include: [
        {
          model: User,
          as: 'updatedBy',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
    });
    return param || null;
  }

  async create(userId: string, fermeId: string) {
    const currentActif = await this.parametrageModel.findOne({
      where: { actif: true, ferme_id: fermeId },
    });
    if (currentActif) {
      await currentActif.update({ actif: false });
    }

    return this.parametrageModel.create({
      actif: true,
      ferme_id: fermeId,
      created_by: userId || null,
    });
  }

  /** Champs modifiables uniquement : jamais ferme_id, created_by ou updated_by. */
  private payloadFrom(dto: UpdateParametrageDto): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    const champs = [
      'cout_standard_poussin',
      'prix_vente_standard',
      'seuil_mortalite_critique_pct',
      'seuil_stock_bas_jours',
      'duree_phase_preparation',
      'duree_phase_demarrage',
      'duree_phase_croissance',
      'duree_phase_finition',
      'duree_phase_commercialisation',
      'duree_phase_nettoyage',
    ] as const;
    for (const key of champs) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    return payload;
  }

  async update(id: string, dto: UpdateParametrageDto, userId: string, fermeId: string) {
    const param = await this.parametrageModel.findByPk(id);
    if (!param) {
      throw new NotFoundException(`Paramétrage #${id} non trouvé`);
    }
    assertFermeOwned(param, fermeId, 'Paramétrage', id);
    await param.update({ ...this.payloadFrom(dto), updated_by: userId || null });
    return param;
  }

  async updateCurrent(dto: UpdateParametrageDto, userId: string, fermeId: string) {
    const param = await this.getActif(fermeId);
    if (!param) {
      const created = await this.create(userId, fermeId);
      return created.update({ ...this.payloadFrom(dto), updated_by: userId || null });
    }
    await param.update({ ...this.payloadFrom(dto), updated_by: userId || null });
    return param;
  }
}
