import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Parametrage } from './parametrage.entity.js';
import { User } from '../auth/user.entity.js';
import { UpdateParametrageDto } from './dto/update-parametrage.dto.js';

@Injectable()
export class ParametragesService {
  constructor(
    @InjectModel(Parametrage)
    private readonly parametrageModel: typeof Parametrage,
  ) {}

  async getActif() {
    const param = await this.parametrageModel.findOne({
      where: { actif: true },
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

  async create(userId?: string) {
    const currentActif = await this.parametrageModel.findOne({
      where: { actif: true },
    });
    if (currentActif) {
      await currentActif.update({ actif: false });
    }

    return this.parametrageModel.create({
      actif: true,
      created_by: userId || null,
    });
  }

  async update(id: string, dto: UpdateParametrageDto, userId?: string) {
    const param = await this.parametrageModel.findByPk(id);
    if (!param) {
      throw new NotFoundException(`Paramétrage #${id} non trouvé`);
    }
    await param.update({ ...dto, updated_by: userId || null });
    return param;
  }

  async updateCurrent(dto: UpdateParametrageDto, userId?: string) {
    const param = await this.getActif();
    if (!param) {
      const created = await this.create(userId);
      return created.update({ ...dto, updated_by: userId || null });
    }
    await param.update({ ...dto, updated_by: userId || null });
    return param;
  }
}
