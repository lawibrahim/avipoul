import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Client } from './client.entity.js';
import { Vente } from '../ventes/vente.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateClientDto } from './dto/create-client.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class ClientsService {
  constructor(
    @InjectModel(Client)
    private readonly clientModel: typeof Client,
    @InjectModel(Vente)
    private readonly venteModel: typeof Vente,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
  ) {}

  async findAll(fermeId: string) {
    return this.clientModel.findAll({
      where: { ferme_id: fermeId },
      order: [['nom', 'ASC']],
    });
  }

  async findOne(id: string, fermeId: string) {
    const client = await this.clientModel.findByPk(id, {
      include: [
        {
          model: User,
          as: 'updatedBy',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
    });
    return assertFermeOwned(client, fermeId, 'Client', id);
  }

  async create(dto: CreateClientDto, fermeId: string) {
    return this.clientModel.create({
      id: dto.id,
      ferme_id: fermeId,
      nom: dto.nom,
      type_client: dto.type_client,
      contact: dto.contact || null,
      adresse: dto.adresse || null,
      notes: dto.notes || null,
    });
  }

  async update(id: string, dto: Partial<CreateClientDto>, userId: string, fermeId: string) {
    const client = await this.findOne(id, fermeId);
    // Allowlist explicite : jamais de ferme_id, id ou updated_by depuis le DTO.
    const payload: Record<string, unknown> = { updated_by: userId || null };
    const champsModifiables = ['nom', 'type_client', 'contact', 'email', 'adresse', 'notes'] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    await client.update(payload);
    return client;
  }

  async remove(id: string, fermeId: string) {
    const client = await this.findOne(id, fermeId);

    const nbVentes = await this.venteModel.count({
      where: { client_id: id },
    });

    if (nbVentes > 0) {
      throw new BadRequestException(
        `Impossible de supprimer ce client : ${nbVentes} vente(s) liée(s). ` +
        `Veuillez d'abord supprimer ou modifier les ventes associées.`
      );
    }

    await client.destroy();
    return { message: 'Client supprimé' };
  }

  async getVentesByClient(id: string, fermeId: string) {
    await this.findOne(id, fermeId);
    return this.venteModel.findAll({
      where: { client_id: id },
      include: [
        {
          model: this.cycleModel,
          attributes: ['id', 'numero_cycle', 'date_reception', 'statut'],
        },
      ],
      order: [['date', 'DESC']],
    });
  }
}
