import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ProduitVeterinaire } from './produit-veterinaire.entity.js';
import { CreateProduitVeterinaireDto } from './dto/create-produit-veterinaire.dto.js';
import { User } from '../auth/user.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';

@Injectable()
export class ProduitsVeterinairesService {
  constructor(
    @InjectModel(ProduitVeterinaire)
    private readonly produitModel: typeof ProduitVeterinaire,
  ) {}

  async findAll(cycleId?: string) {
    const where = cycleId ? { cycle_id: cycleId } : {};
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

  async findOne(id: string) {
    const produit = await this.produitModel.findByPk(id);
    if (!produit) {
      throw new NotFoundException(`Produit vétérinaire #${id} non trouvé`);
    }
    return produit;
  }

  async create(dto: CreateProduitVeterinaireDto, userId?: string) {
    return this.produitModel.create({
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

  async update(id: string, dto: Partial<CreateProduitVeterinaireDto>) {
    const produit = await this.findOne(id);
    await produit.update(dto);
    return produit;
  }

  async utiliserStock(id: string, quantite: number) {
    const produit = await this.findOne(id);
    const stockActuel = Number(produit.quantite_stock);
    if (quantite > stockActuel) {
      throw new BadRequestException(
        `Stock insuffisant pour "${produit.nom}". Disponible : ${stockActuel}, demandé : ${quantite}`,
      );
    }
    await produit.update({ quantite_stock: stockActuel - quantite });
    return produit;
  }

  async remove(id: string) {
    const produit = await this.findOne(id);
    await produit.destroy();
    return { message: 'Produit vétérinaire supprimé' };
  }
}
