import { BadRequestException, Injectable, NotFoundException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Vente } from './vente.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { Mortalite } from '../sante/mortalite.entity.js';
import { Client } from '../clients/client.entity.js';
import { User } from '../auth/user.entity.js';
import { Conflit } from '../conflits/conflit.entity.js';
import { RemisesService } from '../remises/remises.service.js';
import { CreateVenteDto } from './dto/create-vente.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class VentesService {
  constructor(
    @InjectModel(Vente)
    private readonly venteModel: typeof Vente,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
    @InjectModel(Mortalite)
    private readonly mortaliteModel: typeof Mortalite,
    @InjectModel(Client)
    private readonly clientModel: typeof Client,
    @InjectModel(Conflit)
    private readonly conflitModel: typeof Conflit,
    @Inject(RemisesService)
    private readonly remisesService: RemisesService,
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

  async findByCycle(cycleId: string, fermeId: string) {
    await this.assertCycleInFerme(cycleId, fermeId);
    return this.venteModel.findAll({
      where: { cycle_id: cycleId },
      include: [
        {
          model: this.clientModel,
          attributes: ['id', 'nom', 'type_client'],
        },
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

  async findById(id: string, fermeId: string) {
    const vente = await this.venteModel.findByPk(id, {
      attributes: ['id', 'cycle_id'],
    });
    if (!vente) {
      throw new NotFoundException(`Vente #${id} non trouvée`);
    }
    await this.assertCycleInFerme(vente.cycle_id, fermeId);
    return this.venteModel.findByPk(id, {
      include: [
        {
          model: this.clientModel,
          attributes: ['id', 'nom', 'type_client'],
        },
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
  }

  async findAll(fermeId: string) {
    const cycleIds = await this.cycleIds(fermeId);
    if (cycleIds.length === 0) {
      return [];
    }
    return this.venteModel.findAll({
      where: { cycle_id: { [Op.in]: cycleIds } },
      include: [
        {
          model: this.clientModel,
          attributes: ['id', 'nom', 'type_client'],
        },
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

  private async calculerDisponibleVente(cycleId: string): Promise<number> {
    const cycle = await this.cycleModel.findByPk(cycleId);
    if (!cycle) {
      throw new NotFoundException(`Cycle #${cycleId} non trouvé`);
    }

    const mortaliteCumulee = (await this.mortaliteModel.sum('nombre', {
      where: { cycle_id: cycleId },
    })) || 0;

    const effectifVivant = cycle.effectif_initial - mortaliteCumulee;

    const totalDejaVendu = (await this.venteModel.sum('quantite', {
      where: {
        cycle_id: cycleId,
        statut_paiement: { [Op.ne]: 'annule' },
      },
    })) || 0;

    return effectifVivant - totalDejaVendu;
  }

  private async getDetailsDisponibilite(cycleId: string) {
    const cycle = await this.cycleModel.findByPk(cycleId);
    if (!cycle) {
      throw new NotFoundException(`Cycle #${cycleId} non trouvé`);
    }

    const mortaliteCumulee = (await this.mortaliteModel.sum('nombre', {
      where: { cycle_id: cycleId },
    })) || 0;

    const effectifVivant = cycle.effectif_initial - mortaliteCumulee;

    const totalDejaVendu = (await this.venteModel.sum('quantite', {
      where: {
        cycle_id: cycleId,
        statut_paiement: { [Op.ne]: 'annule' },
      },
    })) || 0;

    return { effectifVivant, totalDejaVendu, resteDisponible: effectifVivant - totalDejaVendu };
  }

  async create(dto: CreateVenteDto, userId: string, fermeId: string) {
    if (!dto.client_id) {
      throw new BadRequestException('Un client est obligatoire pour crǸer une vente');
    }

    await this.assertCycleInFerme(dto.cycle_id, fermeId);

    const disponible = await this.calculerDisponibleVente(dto.cycle_id);

    if (dto.quantite > disponible) {
      const { effectifVivant, totalDejaVendu } = await this.getDetailsDisponibilite(dto.cycle_id);
      throw new BadRequestException(
        `Quantité invalide : Il ne reste que ${disponible} poulets vivants disponibles à la vente. ` +
        `Effectif vivant : ${effectifVivant}, Déjà vendu : ${totalDejaVendu}.`
      );
    }

    let remisePct = 0;
    if (dto.client_id) {
      const client = await this.clientModel.findByPk(dto.client_id, {
        attributes: ['id', 'nom', 'type_client', 'ferme_id'],
      });
      if (client) {
        assertFermeOwned(client, fermeId, 'Client', dto.client_id);
        remisePct = await this.remisesService.calculateRemise(
          client.type_client,
          dto.quantite,
          fermeId,
        );
      }
    }

    const montantTotal = dto.quantite * dto.prix_unitaire;
    const remiseMontant = Number(((montantTotal * remisePct) / 100).toFixed(2));

    return this.venteModel.create({
      id: dto.id,
      cycle_id: dto.cycle_id,
      client_id: dto.client_id,
      quantite: dto.quantite,
      prix_unitaire: dto.prix_unitaire,
      date: dto.date,
      mode_paiement: dto.mode_paiement,
      statut_paiement: dto.statut_paiement,
      categorie_produit: dto.categorie_produit || 'poulet_vif',
      remise: dto.remise ?? remiseMontant,
      created_by: userId || null,
    });
  }

  async update(id: string, dto: Partial<CreateVenteDto>, userId: string, fermeId: string) {
    const vente = await this.venteModel.findByPk(id);
    if (!vente) {
      throw new NotFoundException(`Vente #${id} non trouvée`);
    }
    await this.assertCycleInFerme(vente.cycle_id, fermeId);
    if (dto.cycle_id && dto.cycle_id !== vente.cycle_id) {
      await this.assertCycleInFerme(dto.cycle_id, fermeId);
    }
    if (dto.client_id) {
      const client = await this.clientModel.findByPk(dto.client_id, {
        attributes: ['id', 'ferme_id'],
      });
      assertFermeOwned(client, fermeId, 'Client', dto.client_id);
    }

    if (dto.quantite !== undefined) {
      const cycleId = dto.cycle_id || vente.cycle_id;
      const nouvelleQuantite = dto.quantite;

      const { effectifVivant, totalDejaVendu } = await this.getDetailsDisponibilite(cycleId);
      const resteSansCetteVente = effectifVivant - (totalDejaVendu - vente.quantite);

      if (nouvelleQuantite > resteSansCetteVente) {
        throw new BadRequestException(
          `Quantité invalide : Il ne reste que ${resteSansCetteVente} poulets vivants disponibles à la vente. ` +
          `Effectif vivant : ${effectifVivant}, Déjà vendu : ${totalDejaVendu}.`
        );
      }
    }

    // Allowlist explicite : jamais de ferme_id, created_by ou updated_by depuis le DTO.
    const payload: Record<string, unknown> = { updated_by: userId || null };
    const champsModifiables = [
      'cycle_id',
      'client_id',
      'quantite',
      'prix_unitaire',
      'date',
      'mode_paiement',
      'statut_paiement',
      'categorie_produit',
      'remise',
    ] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    await vente.update(payload);
    return vente;
  }

  async remove(id: string, fermeId: string) {
    const vente = await this.venteModel.findByPk(id);
    if (!vente) {
      throw new NotFoundException(`Vente #${id} non trouvée`);
    }
    await this.assertCycleInFerme(vente.cycle_id, fermeId);
    await vente.destroy();
    await this.conflitModel.destroy({ where: { entity: 'ventes', record_id: id } });
    return { message: 'Vente supprimée' };
  }
}
