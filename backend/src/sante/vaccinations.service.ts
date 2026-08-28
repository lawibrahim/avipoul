import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Vaccination } from './vaccination.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateVaccinationDto } from './dto/create-vaccination.dto.js';
import { ProduitVeterinaire } from '../stocks/produit-veterinaire.entity.js';

@Injectable()
export class VaccinationsService {
  constructor(
    @InjectModel(Vaccination)
    private readonly vaccinationModel: typeof Vaccination,
    @InjectModel(ProduitVeterinaire)
    private readonly produitModel: typeof ProduitVeterinaire,
  ) {}

  async findAll() {
    return this.vaccinationModel.findAll({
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

  async findByCycle(cycleId: string) {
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

  async findOne(id: string) {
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
    return vaccination;
  }

  async create(dto: CreateVaccinationDto, userId?: string) {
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

  async update(id: string, dto: Partial<CreateVaccinationDto>, userId?: string) {
    const vaccination = await this.findOne(id);

    const wasRealized = vaccination.date_realisee !== null;
    const isBeingRealized = dto.date_realisee && !wasRealized;

    if (isBeingRealized && dto.produit_id && dto.quantite_utilisee) {
      const produit = await this.produitModel.findByPk(dto.produit_id);
      if (!produit) throw new NotFoundException(`Produit #${dto.produit_id} non trouvé`);
      if (produit.quantite_stock < dto.quantite_utilisee) {
        throw new BadRequestException(`Stock insuffisant. Disponible : ${produit.quantite_stock}`);
      }
      await produit.update({ quantite_stock: produit.quantite_stock - dto.quantite_utilisee });
    }

    await vaccination.update({ ...dto, updated_by: userId || null });
    return vaccination;
  }

  async remove(id: string) {
    const vaccination = await this.findOne(id);
    await vaccination.destroy();
    return { message: 'Vaccination supprimée' };
  }
}
