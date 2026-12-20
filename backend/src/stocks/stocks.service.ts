import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { MouvementStock } from './mouvement-stock.entity.js';
import { ProduitVeterinaire } from './produit-veterinaire.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateMouvementDto } from './dto/create-mouvement.dto.js';
import { TransfertStockDto } from './dto/transfert-stock.dto.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

const SOUS_TYPES_VALIDES: Record<string, string[]> = {
  aliment: ['demarrage', 'croissance', 'finition', 'ponte'],
  litiere: ['copeaux_bois', 'paille', 'cosse_riz'],
};

@Injectable()
export class StocksService {
  constructor(
    @InjectModel(MouvementStock)
    private readonly mouvementModel: typeof MouvementStock,
    @InjectModel(ProduitVeterinaire)
    private readonly produitModel: typeof ProduitVeterinaire,
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
  ) {}

  private async assertCycleInFerme(cycleId: string, fermeId: string): Promise<Cycle> {
    const cycle = await this.cycleModel.findByPk(cycleId, {
      attributes: ['id', 'ferme_id', 'numero_cycle'],
    });
    return assertFermeOwned(cycle, fermeId, 'Cycle', cycleId);
  }

  async findByCycle(cycleId: string, fermeId: string) {
    await this.assertCycleInFerme(cycleId, fermeId);
    return this.mouvementModel.findAll({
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
  }

  async findOne(id: string, fermeId: string) {
    const mouvement = await this.mouvementModel.findByPk(id, {
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
    });
    if (!mouvement) {
      throw new NotFoundException(`Mouvement de stock #${id} non trouvé`);
    }
    await this.assertCycleInFerme(mouvement.cycle_id, fermeId);
    return mouvement;
  }

  async calculerStockDisponible(cycleId: string, typeStock: string, sousType?: string): Promise<number> {
    const where: Record<string, unknown> = { cycle_id: cycleId, type_stock: typeStock };
    if (sousType) where.sous_type = sousType;

    const entrees = await this.mouvementModel.sum('quantite', {
      where: { ...where, sens: 'entree' },
    }) || 0;

    const sorties = await this.mouvementModel.sum('quantite', {
      where: { ...where, sens: 'sortie' },
    }) || 0;

    return Number(entrees) - Number(sorties);
  }

  async create(dto: CreateMouvementDto, userId: string, fermeId: string) {
    await this.assertCycleInFerme(dto.cycle_id, fermeId);
    const VALID_TYPES = ['aliment', 'vaccin', 'litiere'];
    const VALID_SENS = ['entree', 'sortie'];

    if (!VALID_TYPES.includes(dto.type_stock)) {
      throw new BadRequestException(
        `Type de stock invalide. Valeurs autorisées : ${VALID_TYPES.join(', ')}`,
      );
    }
    if (!VALID_SENS.includes(dto.sens)) {
      throw new BadRequestException(
        `Sens invalide. Valeurs autorisées : ${VALID_SENS.join(', ')}`,
      );
    }

    if (dto.sous_type) {
      const validSubTypes = SOUS_TYPES_VALIDES[dto.type_stock] || [];
      if (!validSubTypes.includes(dto.sous_type)) {
        throw new BadRequestException(
          `Sous-type invalide pour "${dto.type_stock}". Valeurs autorisées : ${validSubTypes.join(', ')}`,
        );
      }
    }

    if (dto.sens === 'sortie') {
      const stockDisponible = await this.calculerStockDisponible(
        dto.cycle_id,
        dto.type_stock,
        dto.sous_type,
      );
      if (dto.quantite > stockDisponible) {
        throw new BadRequestException(
          `Stock insuffisant. Disponible : ${stockDisponible}, demandé : ${dto.quantite}`,
        );
      }
    }

    return this.mouvementModel.create({
      id: dto.id,
      cycle_id: dto.cycle_id,
      type_stock: dto.type_stock,
      sous_type: dto.sous_type || null,
      sens: dto.sens,
      quantite: dto.quantite,
      unite: dto.unite || 'kg',
      cout: dto.sens === 'entree' ? (dto.cout || 0) : 0,
      date: dto.date,
      fournisseur: dto.fournisseur || null,
      notes: dto.notes || null,
      motif: dto.motif || null,
      created_by: userId || null,
      created_at: new Date(),
    });
  }

  async remove(id: string, fermeId: string) {
    const mouvement = await this.mouvementModel.findByPk(id);
    if (!mouvement) {
      throw new NotFoundException(`Mouvement de stock #${id} non trouvé`);
    }
    await this.assertCycleInFerme(mouvement.cycle_id, fermeId);
    await mouvement.destroy();
    return { message: 'Mouvement de stock supprimé' };
  }

  async transfert(dto: TransfertStockDto, userId: string, fermeId: string) {
    if (dto.source_cycle_id === dto.cible_cycle_id) {
      throw new BadRequestException(
        'Le cycle source et le cycle cible doivent être différents',
      );
    }
    const [source, cible] = await Promise.all([
      this.assertCycleInFerme(dto.source_cycle_id, fermeId),
      this.assertCycleInFerme(dto.cible_cycle_id, fermeId),
    ]);

    if (dto.type_stock === 'vaccin') {
      return this.transfertVaccin(dto, cible, userId, fermeId);
    }
    return this.transfertParMouvements(dto, source, cible, userId);
  }

  private async transfertVaccin(
    dto: TransfertStockDto,
    cible: Cycle,
    _userId: string,
    fermeId: string,
  ) {
    if (!dto.produit_id) {
      throw new BadRequestException(
        'produit_id est requis pour le transfert d’un vaccin',
      );
    }
    const produit = await this.produitModel.findByPk(dto.produit_id);
    if (!produit) {
      throw new NotFoundException('Produit vétérinaire introuvable');
    }
    if (produit.ferme_id && produit.ferme_id !== fermeId) {
      throw new NotFoundException('Produit vétérinaire introuvable');
    }
    if (produit.cycle_id !== dto.source_cycle_id) {
      throw new BadRequestException(
        `Ce produit n’appartient pas au cycle source`,
      );
    }
    if (Number(produit.quantite_stock) <= 0) {
      throw new BadRequestException(
        `Aucun stock restant pour "${produit.nom}"`,
      );
    }
    const aujourdHui = new Date().toISOString().slice(0, 10);
    if (produit.date_peremption && produit.date_peremption < aujourdHui) {
      throw new BadRequestException(
        `"${produit.nom}" est périmé depuis le ${produit.date_peremption} : transfert impossible, effectuez une sortie pour péremption`,
      );
    }
    await produit.update({ cycle_id: cible.id });
    return {
      message: `Transfert de "${produit.nom}" vers le cycle #${cible.numero_cycle} effectué`,
      produit,
    };
  }

  private async transfertParMouvements(
    dto: TransfertStockDto,
    source: Cycle,
    cible: Cycle,
    userId?: string,
  ) {
    const quantite =
      Math.round(Number(dto.quantite ?? 0) * 1000) / 1000;
    if (!(quantite > 0)) {
      throw new BadRequestException('Quantité de transfert invalide');
    }
    const disponible = await this.calculerStockDisponible(
      source.id,
      dto.type_stock,
      dto.sous_type,
    );
    if (quantite > disponible) {
      throw new BadRequestException(
        `Stock insuffisant. Disponible : ${disponible}, demandé : ${quantite}`,
      );
    }
    const unite = dto.unite || 'kg';
    const date = new Date().toISOString().slice(0, 10);
    const base = {
      type_stock: dto.type_stock,
      sous_type: dto.sous_type || null,
      quantite,
      unite,
      cout: 0,
      date,
      fournisseur: '',
      motif: 'transfert_cycle' as const,
      created_by: userId || null,
    };
    const transaction = await this.mouvementModel.sequelize!.transaction();
    try {
      await this.mouvementModel.create(
        {
          ...(dto.id ? { id: dto.id } : {}),
          ...base,
          cycle_id: source.id,
          sens: 'sortie',
          notes: `Transfert vers le cycle #${cible.numero_cycle}`,
        },
        { transaction },
      );
      await this.mouvementModel.create(
        {
          ...base,
          cycle_id: cible.id,
          sens: 'entree',
          notes: `Transfert depuis le cycle #${source.numero_cycle}`,
        },
        { transaction },
      );
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      if ((err as { name?: string })?.name === 'SequelizeUniqueConstraintError') {
        return { message: 'Transfert déjà enregistré' };
      }
      throw err;
    }
    return {
      message: `Transfert de ${quantite} ${unite} vers le cycle #${cible.numero_cycle} effectué`,
    };
  }
}
