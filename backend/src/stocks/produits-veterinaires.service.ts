import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ProduitVeterinaire } from './produit-veterinaire.entity.js';
import { CreateProduitVeterinaireDto } from './dto/create-produit-veterinaire.dto.js';
import { User } from '../auth/user.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

/** Borne superieure serveur d'une utilisation de stock en une fois. */
const MAX_QUANTITE_UTILISATION = 1_000_000;

@Injectable()
export class ProduitsVeterinairesService {
  constructor(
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

  async findAll(cycleId: string | undefined, fermeId: string) {
    if (cycleId) {
      await this.assertCycleInFerme(cycleId, fermeId);
    }
    const where: Record<string, unknown> = { ferme_id: fermeId };
    if (cycleId) where.cycle_id = cycleId;
    return this.produitModel.findAll({
      where,
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
        {
          model: Cycle,
          as: 'cycle',
          attributes: ['id', 'numero_cycle'],
        },
        {
          model: Cycle,
          as: 'cycle_achat',
          attributes: ['id', 'numero_cycle'],
        },
      ],
      order: [['nom', 'ASC']],
    });
  }

  async findOne(id: string, fermeId: string) {
    const produit = await this.produitModel.findByPk(id);
    return assertFermeOwned(produit, fermeId, 'Produit vétérinaire', id);
  }

  async create(dto: CreateProduitVeterinaireDto, userId: string, fermeId: string) {
    if (dto.cycle_id) {
      await this.assertCycleInFerme(dto.cycle_id, fermeId);
    }
    return this.produitModel.create({
      ferme_id: fermeId,
      nom: dto.nom,
      type_produit: dto.type_produit,
      quantite_stock: dto.quantite_stock,
      unite: dto.unite || 'dose',
      seuil_alerte: dto.seuil_alerte ?? 0,
      prix_unitaire: dto.prix_unitaire ?? 0,
      date_peremption: dto.date_peremption || null,
      fournisseur: dto.fournisseur || '',
      cycle_id: dto.cycle_id || null,
      // Le cycle d'achat est figé à la création : le transfert automatique
      // des résidus vers un nouveau cycle ne doit jamais l'écraser.
      cycle_achat_id: dto.cycle_id || null,
      created_by: userId || null,
    });
  }

  async update(id: string, dto: Partial<CreateProduitVeterinaireDto>, fermeId: string) {
    const produit = await this.findOne(id, fermeId);
    if (dto.cycle_id) {
      await this.assertCycleInFerme(dto.cycle_id, fermeId);
    }
    // Allowlist explicite : jamais de ferme_id, cycle_achat_id ou created_by depuis le DTO.
    const payload: Record<string, unknown> = {};
    const champsModifiables = [
      'nom',
      'type_produit',
      'quantite_stock',
      'unite',
      'seuil_alerte',
      'prix_unitaire',
      'date_peremption',
      'fournisseur',
      'cycle_id',
    ] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    await produit.update(payload);
    return produit;
  }

  /**
   * Deduit une quantite du stock d'un produit.
   * Validation stricte (nombre fini, strictement positif, borne) puis
   * transaction verrouillee pour eviter la course lecture/ecriture.
   */
  async utiliserStock(id: string, quantiteRaw: unknown, fermeId: string) {
    if (typeof quantiteRaw !== 'number' && typeof quantiteRaw !== 'string') {
      throw new BadRequestException('La quantité doit être un nombre strictement positif');
    }
    const quantite = Number(quantiteRaw);
    if (!Number.isFinite(quantite) || quantite <= 0) {
      throw new BadRequestException('La quantité doit être un nombre strictement positif');
    }
    if (quantite > MAX_QUANTITE_UTILISATION) {
      throw new BadRequestException(
        `Quantité trop élevée (maximum ${MAX_QUANTITE_UTILISATION})`,
      );
    }

    const sequelize = this.produitModel.sequelize;
    if (!sequelize) {
      throw new Error('Connexion base de données indisponible');
    }

    return sequelize.transaction(async (transaction) => {
      const produit = await this.produitModel.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!produit || produit.ferme_id !== fermeId) {
        throw new NotFoundException(`Produit vétérinaire #${id} non trouvé`);
      }
      const stockActuel = Number(produit.quantite_stock);
      if (quantite > stockActuel) {
        throw new BadRequestException(
          `Stock insuffisant pour "${produit.nom}". Disponible : ${stockActuel}, demandé : ${quantite}`,
        );
      }
      await produit.update(
        { quantite_stock: stockActuel - quantite },
        { transaction },
      );
      return produit;
    });
  }

  async remove(id: string, fermeId: string) {
    const produit = await this.findOne(id, fermeId);
    await produit.destroy();
    return { message: 'Produit vétérinaire supprimé' };
  }
}
