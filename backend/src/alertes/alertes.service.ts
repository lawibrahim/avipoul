import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Alerte } from './alerte.entity.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

@Injectable()
export class AlertesService {
  constructor(
    @InjectModel(Alerte)
    private readonly alerteModel: typeof Alerte,
  ) {}

  /**
   * Creation d'alerte, y compris depuis les jobs internes. `ferme_id` doit
   * etre fourni des qu'un cycle, un risque ou un produit est reference.
   */
  async createAlerte(
    type_alerte: string,
    niveau: string,
    message: string,
    cycle_id?: string | null,
    risque_id?: string | null,
    produit_veterinaire_id?: string | null,
    ferme_id?: string | null,
  ) {
    return this.alerteModel.create({
      type_alerte,
      niveau,
      message,
      cycle_id: cycle_id || null,
      risque_id: risque_id || null,
      produit_veterinaire_id: produit_veterinaire_id || null,
      ferme_id: ferme_id || null,
    });
  }

  async findExistingAlert(
    type_alerte: string,
    produit_veterinaire_id?: string,
    cycle_id?: string,
    ferme_id?: string,
  ) {
    const where: Record<string, unknown> = {
      type_alerte,
      resolue: false,
    };
    if (produit_veterinaire_id) where.produit_veterinaire_id = produit_veterinaire_id;
    if (cycle_id) where.cycle_id = cycle_id;
    if (ferme_id) where.ferme_id = ferme_id;
    return this.alerteModel.findOne({ where });
  }

  async getAlertesNonResolues(fermeId: string) {
    return this.alerteModel.findAll({
      where: { resolue: false, ferme_id: fermeId },
      order: [['created_at', 'DESC']],
    });
  }

  async findAll(fermeId: string) {
    return this.alerteModel.findAll({
      where: { ferme_id: fermeId },
      order: [['created_at', 'DESC']],
    });
  }

  async findAllWithResolved(fermeId: string) {
    return this.alerteModel.findAll({
      where: { ferme_id: fermeId },
      order: [['resolue', 'ASC'], ['created_at', 'DESC']],
    });
  }

  async findOne(id: string, fermeId: string) {
    const alerte = await this.alerteModel.findByPk(id);
    if (!alerte) throw new NotFoundException(`Alerte #${id} non trouvée`);
    return assertFermeOwned(alerte, fermeId, 'Alerte', id);
  }

  async markAsResolue(id: string, fermeId: string) {
    const alerte = await this.findOne(id, fermeId);
    await alerte.update({ resolue: true, resolue_at: new Date() });
    return alerte;
  }

  async remove(id: string, fermeId: string) {
    const alerte = await this.findOne(id, fermeId);
    await alerte.destroy();
    return { message: 'Alerte supprimée' };
  }
}
