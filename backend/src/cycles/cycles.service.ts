import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Cycle } from './cycle.entity.js';
import { Mortalite } from '../sante/mortalite.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { ProduitVeterinaire } from '../stocks/produit-veterinaire.entity.js';
import { Depense } from '../finances/depense.entity.js';
import { Vente } from '../ventes/vente.entity.js';
import { Parametrage } from '../parametrages/parametrage.entity.js';
import { AppLogger } from '../logger/logger.service.js';
import { Risque } from '../risques/risque.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateCycleDto } from './dto/create-cycle.dto.js';
import { UpdateCycleDto } from './dto/update-cycle.dto.js';
import { SyncService } from '../sync/sync.service.js';
import { Inject } from '@nestjs/common';
import { WeighingsService } from '../weighings/weighings.service.js';
import { assertFermeOwned } from '../common/ferme-scope.js';

const VALID_PHASES = [
  'preparation',
  'demarrage',
  'croissance',
  'finition',
  'commercialisation',
  'nettoyage',
];

export interface ResiduStock {
  type_stock: string;
  sous_type: string | null;
  unite: string;
  quantite: number;
  produit_id?: string;
  nom?: string | null;
  date_peremption?: string | null;
}

export interface TransfertAutoResidu {
  type_stock: string;
  libelle: string;
  quantite: number;
  unite: string;
  statut: 'transfere' | 'rejete_perime';
}

const LIBELLES_TYPE_STOCK: Record<string, string> = {
  aliment: 'Aliment',
  litiere: 'Litière',
  vaccin: 'Vaccin',
};

const LIBELLES_SOUS_TYPE: Record<string, string> = {
  demarrage: 'démarrage',
  croissance: 'croissance',
  finition: 'finition',
  ponte: 'ponte',
  copeaux_bois: 'copeaux de bois',
  paille: 'paille',
  cosse_riz: 'cosse de riz',
};

@Injectable()
export class CyclesService {
  constructor(
    @InjectModel(Cycle)
    private readonly cycleModel: typeof Cycle,
    @InjectModel(Mortalite)
    private readonly mortaliteModel: typeof Mortalite,
    @InjectModel(MouvementStock)
    private readonly mouvementStockModel: typeof MouvementStock,
    @InjectModel(ProduitVeterinaire)
    private readonly produitVetModel: typeof ProduitVeterinaire,
    @InjectModel(Depense)
    private readonly depenseModel: typeof Depense,
    @InjectModel(Vente)
    private readonly venteModel: typeof Vente,
    @InjectModel(Parametrage)
    private readonly parametrageModel: typeof Parametrage,
    @InjectModel(Risque)
    private readonly risqueModel: typeof Risque,
    @Inject(SyncService)
    private readonly syncService: SyncService,
    @Inject(WeighingsService)
    private readonly weighingsService: WeighingsService,
  ) {}

  async findAll(statut: string | undefined, fermeId: string) {
    const where: Record<string, unknown> = { ferme_id: fermeId };
    if (statut) {
      where.statut = statut;
    }
    return this.cycleModel.findAll({
      where,
      order: [['date_reception', 'DESC']],
    });
  }

  /** Verifie qu'un cycle appartient a la ferme ; 404 sinon (aucune fuite). */
  async assertAccess(id: string, fermeId: string): Promise<void> {
    const cycle = await this.cycleModel.findByPk(id, {
      attributes: ['id', 'ferme_id'],
    });
    assertFermeOwned(cycle, fermeId, 'Cycle', id);
  }

  async findOne(id: string) {
    const cycle = await this.cycleModel.findByPk(id, {
      include: [
        { model: this.mortaliteModel, order: [['date', 'DESC']] },
        { model: this.mouvementStockModel, order: [['date', 'DESC']] },
        {
          model: User,
          as: 'updatedBy',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
    });
    if (!cycle) {
      throw new NotFoundException(`Cycle #${id} non trouvé`);
    }
    return cycle;
  }

  async create(dto: CreateCycleDto, userId: string, fermeId: string) {
    const enCours = await this.cycleModel.findOne({
      where: { statut: 'en_cours', ferme_id: fermeId },
      order: [['numero_cycle', 'DESC']],
    });
    if (enCours) {
      throw new BadRequestException(
        `Un cycle est déjà en cours (#${enCours.numero_cycle}). Clôturez-le avant de créer un nouveau cycle.`,
      );
    }

    const lastCycle = await this.cycleModel.findOne({
      where: { ferme_id: fermeId },
      order: [['numero_cycle', 'DESC']],
    });
    const nextNumero = lastCycle ? lastCycle.numero_cycle + 1 : 1;

    const nouveauCycle = await this.cycleModel.create({
      id: dto.id,
      ferme_id: fermeId,
      numero_cycle: nextNumero,
      date_reception: dto.date_reception,
      effectif_initial: dto.effectif_initial,
      cout_achat_poussins: dto.cout_achat_poussins,
      poids_initial_g: dto.poids_initial_g ?? 40,
      poids_initial_source: dto.poids_initial_source ?? 'default',
      phase_changed_at: new Date(),
      created_by: dto.created_by || null,
    });

    let transferts: TransfertAutoResidu[] = [];
    try {
      transferts = await this.associerResidusAuDernierCycleCloture(
        nouveauCycle,
      );
    } catch {
      AppLogger.error(
        'Association automatique des résidus du cycle précédent échouée',
        undefined,
        'Cycles',
      );
    }

    return { ...nouveauCycle.toJSON(), transferts };
  }

  /**
   * Associe automatiquement les résidus du dernier cycle clôturé au nouveau
   * cycle : stocks (aliment/litière) via une sortie + une entrée de motif
   * 'transfert_cycle', produits vétérinaires via réassignation de leur
   * cycle_id. Les produits périmés sont rejetés et restent rattachés au
   * cycle clôturé.
   */
  private async associerResidusAuDernierCycleCloture(
    nouveauCycle: Cycle,
  ): Promise<TransfertAutoResidu[]> {
    const dernierCloture = await this.cycleModel.findOne({
      where: { statut: 'cloture', ferme_id: nouveauCycle.ferme_id ?? undefined },
      order: [['date_cloture', 'DESC']],
    });
    if (!dernierCloture) return [];

    const aujourdhui = new Date().toISOString().slice(0, 10);
    const dateMouvement = nouveauCycle.date_reception || aujourdhui;
    const resultats: TransfertAutoResidu[] = [];

    const mouvements = await this.mouvementStockModel.findAll({
      where: { cycle_id: dernierCloture.id },
      attributes: ['type_stock', 'sous_type', 'sens', 'quantite', 'unite'],
      raw: true,
    });
    const restant = new Map<string, number>();
    for (const m of mouvements) {
      const delta =
        m.sens === 'entree' ? Number(m.quantite) : -Number(m.quantite);
      const cle = `${m.type_stock}|${m.sous_type ?? ''}|${m.unite}`;
      restant.set(cle, (restant.get(cle) || 0) + delta);
    }

    const transaction = await this.mouvementStockModel.sequelize!.transaction();
    try {
      for (const [cle, q] of restant.entries()) {
        if (!(q > 0)) continue;
        const parts = cle.split('|');
        const type_stock = parts[0] ?? '';
        const sous_type = parts[1] ?? '';
        const unite = parts[2] ?? '';
        const quantite = Math.round(q * 1000) / 1000;
        await this.mouvementStockModel.create(
          {
            cycle_id: dernierCloture.id,
            type_stock,
            sous_type: sous_type || null,
            sens: 'sortie',
            quantite,
            unite,
            cout: 0,
            date: dateMouvement,
            fournisseur: '',
            motif: 'transfert_cycle',
            notes: `Transfert automatique vers le cycle #${nouveauCycle.numero_cycle}`,
            created_by: nouveauCycle.created_by ?? null,
          },
          { transaction },
        );
        await this.mouvementStockModel.create(
          {
            cycle_id: nouveauCycle.id,
            type_stock,
            sous_type: sous_type || null,
            sens: 'entree',
            quantite,
            unite,
            cout: 0,
            date: dateMouvement,
            fournisseur: '',
            motif: 'transfert_cycle',
            notes: `Transfert automatique depuis le cycle #${dernierCloture.numero_cycle}`,
            created_by: nouveauCycle.created_by ?? null,
          },
          { transaction },
        );
        resultats.push({
          type_stock,
          libelle: `${LIBELLES_TYPE_STOCK[type_stock] ?? type_stock}${
            sous_type ? ` ${LIBELLES_SOUS_TYPE[sous_type] ?? sous_type}` : ''
          }`,
          quantite,
          unite,
          statut: 'transfere',
        });
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }

    const produits = await this.produitVetModel.findAll({
      where: { cycle_id: dernierCloture.id, quantite_stock: { [Op.gt]: 0 } },
    });
    for (const p of produits) {
      if (p.date_peremption && p.date_peremption < aujourdhui) {
        resultats.push({
          type_stock: 'vaccin',
          libelle: p.nom,
          quantite: Number(p.quantite_stock),
          unite: p.unite,
          statut: 'rejete_perime',
        });
        continue;
      }
      await p.update({ cycle_id: nouveauCycle.id });
      resultats.push({
        type_stock: 'vaccin',
        libelle: p.nom,
        quantite: Number(p.quantite_stock),
        unite: p.unite,
        statut: 'transfere',
      });
    }

    return resultats;
  }

  async update(id: string, dto: UpdateCycleDto, userId?: string) {
    const cycle = await this.findOne(id);
    if (cycle.statut === 'cloture') {
      // Un cycle clôturé reste modifiable uniquement sur les données de poids
      // (pesée réelle enregistrée après coup). Tout le reste est figé.
      const champsPoids = [
        'poids_initial_g',
        'poids_initial_source',
        'poids_moyen_final_kg',
        'poids_final_source',
      ];
      const autres = Object.keys(dto).filter(
        (k) => !champsPoids.includes(k) && dto[k as keyof UpdateCycleDto] !== undefined,
      );
      if (autres.length > 0) {
        throw new BadRequestException(
          'Impossible de modifier un cycle clôturé (seuls les poids du lot peuvent être corrigés)',
        );
      }
    }

    // Allowlist explicite : jamais de ferme_id, created_by ou updated_by depuis le DTO.
    const payload: Record<string, unknown> = { updated_by: userId || null };
    const champsModifiables = [
      'date_reception',
      'effectif_initial',
      'cout_achat_poussins',
      'poids_initial_g',
      'poids_initial_source',
      'poids_moyen_final_kg',
      'poids_final_source',
    ] as const;
    for (const key of champsModifiables) {
      if (dto[key] !== undefined) payload[key] = dto[key];
    }
    if ('poids_moyen_final_kg' in payload) {
      const poidsFinal = Number(payload.poids_moyen_final_kg);
      if (!poidsFinal || poidsFinal <= 0) {
        payload.poids_moyen_final_kg = null;
        payload.poids_final_source = null;
      } else if (!payload.poids_final_source) {
        payload.poids_final_source = 'pesee';
      }
    }
    await cycle.update(payload);
    return cycle;
  }

  async updatePhase(id: string, phase: string, userId?: string) {
    if (!VALID_PHASES.includes(phase)) {
      throw new BadRequestException(
        `Phase invalide. Valeurs autorisées : ${VALID_PHASES.join(', ')}`,
      );
    }
    const cycle = await this.findOne(id);
    if (cycle.statut === 'cloture') {
      throw new BadRequestException(
        'Impossible de changer la phase d\'un cycle clôturé',
      );
    }
    await cycle.update({
      phase_courante: phase,
      phase_changed_at: new Date(),
      updated_by: userId || null,
    });
    return cycle;
  }

  async verifierCloture(id: string) {
    const cycle = await this.findOne(id);

    const venteOngoing = {
      cycle_id: id,
      statut_paiement: { [Op.ne]: 'annule' as const },
    };

    const [
      totalVentes,
      ventesValidees,
      ventesNonValidees,
      ventesImpayees,
      totalSorties,
      sortiesValidees,
      totalMortalites,
      mortalitesValidees,
    ] = await Promise.all([
      this.venteModel.count({ where: venteOngoing }),
      this.venteModel.count({
        where: { ...venteOngoing, valide_le: { [Op.ne]: null } },
      }),
      this.venteModel.count({
        where: { ...venteOngoing, valide_le: null },
      }),
      this.venteModel.count({
        where: {
          cycle_id: id,
          statut_paiement: { [Op.in]: ['impaye', 'partiel'] },
        },
      }),
      this.mouvementStockModel.count({
        where: { cycle_id: id, sens: 'sortie' },
      }),
      this.mouvementStockModel.count({
        where: { cycle_id: id, sens: 'sortie', valide_le: { [Op.ne]: null } },
      }),
      this.mortaliteModel.count({ where: { cycle_id: id } }),
      this.mortaliteModel.count({
        where: { cycle_id: id, valide_le: { [Op.ne]: null } },
      }),
    ]);

    const mortaliteCumulee = await this.mortaliteModel.sum('nombre', {
      where: { cycle_id: id },
    });
    const effectifVivant =
      cycle.effectif_initial - (mortaliteCumulee || 0);
    const tauxMortalite =
      cycle.effectif_initial > 0
        ? parseFloat(
            (((mortaliteCumulee || 0) / cycle.effectif_initial) * 100).toFixed(2),
          )
        : 0;

    let finances = {
      cout_total: 0,
      total_ventes: 0,
      marge: 0,
      cout_revient_par_poulet: 0,
      seuil_rentabilite: 0,
    };
    try {
      const coutTotal = await this.calculerCoutTotal(id);
      const totalVentesFin = await this.calculerTotalVentes(id);
      finances = {
        cout_total: coutTotal,
        total_ventes: totalVentesFin,
        marge: parseFloat((totalVentesFin - coutTotal).toFixed(2)),
        cout_revient_par_poulet: await this.calculerCoutRevientParPoulet(id),
        seuil_rentabilite: await this.calculerSeuilRentabilite(id),
      };
    } catch {
      finances = {
        cout_total: 0,
        total_ventes: 0,
        marge: 0,
        cout_revient_par_poulet: 0,
        seuil_rentabilite: 0,
      };
    }

    const enAttente: { code: string; label: string; count: number }[] = [];
    if (ventesNonValidees > 0) {
      enAttente.push({
        code: 'ventes_non_validees',
        label: 'vente(s) non validée(s)',
        count: ventesNonValidees,
      });
    }
    if (ventesImpayees > 0) {
      enAttente.push({
        code: 'ventes_impayees',
        label: 'vente(s) impayée(s) ou partiellement payée(s)',
        count: ventesImpayees,
      });
    }
    const sortiesNonValidees = totalSorties - sortiesValidees;
    if (sortiesNonValidees > 0) {
      enAttente.push({
        code: 'sorties_non_validees',
        label: 'sortie(s) de stock non validée(s)',
        count: sortiesNonValidees,
      });
    }
    const mortalitesNonValidees = totalMortalites - mortalitesValidees;
    if (mortalitesNonValidees > 0) {
      enAttente.push({
        code: 'mortalites_non_validees',
        label: 'mortalité(s) non validée(s)',
        count: mortalitesNonValidees,
      });
    }

    const recommandations: { code: string; label: string; count: number }[] = [];

    const mouvements = await this.mouvementStockModel.findAll({
      where: { cycle_id: id },
      attributes: ['type_stock', 'sous_type', 'sens', 'quantite', 'unite'],
      raw: true,
    });
    const stockRestant = new Map<string, number>();
    for (const m of mouvements) {
      const delta = m.sens === 'entree' ? Number(m.quantite) : -Number(m.quantite);
      const cle = `${m.type_stock}|${m.sous_type ?? ''}|${m.unite}`;
      stockRestant.set(cle, (stockRestant.get(cle) || 0) + delta);
    }
    const residus: ResiduStock[] = Array.from(stockRestant.entries())
      .filter(([, q]) => q > 0)
      .map(([cle, q]) => {
        const parts = cle.split('|');
        const type_stock = parts[0] ?? '';
        const sous_type = parts[1] ?? '';
        const unite = parts[2] ?? '';
        return {
          type_stock,
          sous_type: sous_type || null,
          unite,
          quantite: parseFloat(q.toFixed(3)),
        };
      });

    const produitsVet = await this.produitVetModel.findAll({
      where: { cycle_id: id, quantite_stock: { [Op.gt]: 0 } },
      attributes: ['id', 'nom', 'quantite_stock', 'unite', 'date_peremption'],
      raw: true,
    });
    for (const p of produitsVet as Array<{
      id: string;
      nom: string;
      quantite_stock: number;
      unite: string;
      date_peremption: string | null;
    }>) {
      residus.push({
        type_stock: 'vaccin',
        sous_type: null,
        unite: p.unite,
        quantite: Number(p.quantite_stock),
        produit_id: p.id,
        nom: p.nom,
        date_peremption: p.date_peremption ?? null,
      });
    }

    const ordreType: Record<string, number> = { aliment: 0, vaccin: 1, litiere: 2 };
    residus.sort(
      (a, b) =>
        (ordreType[a.type_stock] ?? 9) - (ordreType[b.type_stock] ?? 9) ||
        (a.nom ?? a.sous_type ?? '').localeCompare(b.nom ?? b.sous_type ?? ''),
    );
    const restantParType = new Map<string, number>();
    for (const r of residus) {
      restantParType.set(
        r.type_stock,
        (restantParType.get(r.type_stock) || 0) + r.quantite,
      );
    }
    for (const [type, q] of restantParType) {
      recommandations.push({
        code: 'stock_restant',
        label: `${type} de stock non consommé(s)`,
        count: parseFloat(q.toFixed(3)),
      });
    }

    const risquesActifs = await this.risqueModel.count({
      where: { actif: true, ferme_id: cycle.ferme_id ?? undefined },
    });
    if (risquesActifs > 0) {
      recommandations.push({
        code: 'risques_actifs',
        label: 'risque(s) signalé(s) encore actif(s)',
        count: risquesActifs,
      });
    }

    const appareilsEnRetard = await this.syncService.appareilsEnRetard(
      id,
      cycle.created_by,
    );
    if (appareilsEnRetard.length > 0) {
      enAttente.push({
        code: 'appareils_non_synchronises',
        label: 'appareil(s) non synchronisé(s)',
        count: appareilsEnRetard.length,
      });
    }

    return {
      cycle_id: cycle.id,
      numero_cycle: cycle.numero_cycle,
      statut: cycle.statut,
      cloturable: enAttente.length === 0,
      en_attente: enAttente,
      appareils_en_retard: appareilsEnRetard,
      recommandations,
      residus,
      effectif: {
        initial: cycle.effectif_initial,
        morts: mortaliteCumulee || 0,
        vivant: effectifVivant,
        taux_mortalite_pct: tauxMortalite,
      },
      ventes: {
        total: totalVentes,
        validees: ventesValidees,
        non_validees: ventesNonValidees,
        impayees: ventesImpayees,
      },
      sorties_stock: {
        total: totalSorties,
        validees: sortiesValidees,
        non_validees: totalSorties - sortiesValidees,
      },
      mortalites: {
        total: totalMortalites,
        validees: mortalitesValidees,
        non_validees: totalMortalites - mortalitesValidees,
      },
      finances,
    };
  }

  async cloturer(id: string) {
    const cycle = await this.findOne(id);
    if (cycle.statut === 'cloture') {
      throw new BadRequestException('Ce cycle est déjà clôturé');
    }

    const appareilsEnRetard = await this.syncService.appareilsEnRetard(
      id,
      cycle.created_by,
    );
    if (appareilsEnRetard.length > 0) {
      const detail = appareilsEnRetard
        .map((a) => `${a.nom} ${a.prenom ?? ''}`.trim() || 'utilisateur')
        .join(', ');
      throw new BadRequestException(
        `Clôture impossible : ${appareilsEnRetard.length} appareil(s) non synchronisé(s) (${detail}). ` +
          `Tous les appareils de l'équipe doivent avoir synchronisé récemment avant de clôturer.`,
      );
    }

    const verification = await this.verifierCloture(id);
    if (!verification.cloturable) {
      const detail = verification.en_attente
        .map((item) => `${item.count} ${item.label}`)
        .join(', ');
      throw new BadRequestException(
        `Clôture impossible : il reste à régler pour ce cycle — ${detail}.`,
      );
    }

    const mortaliteCumulee = await this.mortaliteModel.sum('nombre', {
      where: { cycle_id: id },
    });

    const coutTotal = await this.calculerCoutTotal(id);
    const totalVentes = await this.calculerTotalVentes(id);
    const effectifVivant = await this.calculerEffectifVivant(id);
    const coutRevientParPoulet = await this.calculerCoutRevientParPoulet(id);
    const marge = await this.calculerMarge(id);
    const seuilRentabilite = await this.calculerSeuilRentabilite(id);

    const today = new Date().toISOString().split('T')[0]!;

    await cycle.update({
      statut: 'cloture',
      date_cloture: today,
      bilan_cout_total: coutTotal,
      bilan_recettes: totalVentes,
      bilan_marge: marge,
      bilan_mortalite_cumulee: mortaliteCumulee || 0,
      bilan_cout_revient_par_poulet: coutRevientParPoulet,
      bilan_seuil_rentabilite: seuilRentabilite,
    });

    return cycle;
  }

  async getStats(id: string) {
    const cycle = await this.findOne(id);
    const mortaliteCumulee = await this.mortaliteModel.sum('nombre', {
      where: { cycle_id: id },
    });
    const effectifVivant =
      cycle.effectif_initial - (mortaliteCumulee || 0);
    const tauxMortalite =
      cycle.effectif_initial > 0
        ? parseFloat(
            (((mortaliteCumulee || 0) / cycle.effectif_initial) * 100).toFixed(2),
          )
        : 0;

    return {
      cycle_id: cycle.id,
      numero_cycle: cycle.numero_cycle,
      effectif_initial: cycle.effectif_initial,
      effectif_vivant: effectifVivant,
      mortalite_cumulee: mortaliteCumulee || 0,
      taux_mortalite_pct: tauxMortalite,
      phase_courante: cycle.phase_courante,
      statut: cycle.statut,
    };
  }

  async calculerCoutTotal(cycleId: string): Promise<number> {
    const cycle = await this.findOne(cycleId);

    const depenses = await this.depenseModel.findAll({
      where: { cycle_id: cycleId },
      attributes: ['montant'],
      raw: true,
    });

    const totalDepenses = depenses.reduce((sum, d) => sum + parseFloat(d.montant as unknown as string || '0'), 0);

    const coutStockEntrees = await this.mouvementStockModel.sum('cout', {
      where: { cycle_id: cycleId, sens: 'entree' },
    }) || 0;

    // Les produits vétérinaires sont comptés dans le cycle où ils ont été
    // ACHETÉS (cycle_achat_id), pas dans celui où leur stock restant est
    // rattaché après transfert automatique des résidus.
    const produitsVet = await this.produitVetModel.findAll({
      where: { cycle_achat_id: cycleId },
      attributes: ['prix_unitaire', 'quantite_stock'],
      raw: true,
    });
    const coutVaccins = produitsVet.reduce(
      (sum, p) => sum + (Number(p.prix_unitaire) * Number(p.quantite_stock)),
      0,
    );

    const coutPoussins = (Number(cycle.cout_achat_poussins) || 0) * (Number(cycle.effectif_initial) || 0);
    const coutTotal = coutPoussins + totalDepenses + Number(coutStockEntrees) + coutVaccins;

    return parseFloat(coutTotal.toFixed(2));
  }

  async calculerTotalVentes(cycleId: string): Promise<number> {
    const ventes = await this.venteModel.findAll({
      where: { cycle_id: cycleId, statut_paiement: { [Op.ne]: 'annule' } },
    });

    const total = ventes.reduce((sum, v) => {
      const qte = Number(v.quantite) || 0;
      const prix = Number(v.prix_unitaire) || 0;
      const remise = Number(v.remise) || 0;
      return sum + qte * prix - remise;
    }, 0);

    return parseFloat(total.toFixed(2));
  }

  async calculerEffectifVivant(cycleId: string): Promise<number> {
    const cycle = await this.findOne(cycleId);
    const mortaliteCumulee = await this.mortaliteModel.sum('nombre', {
      where: { cycle_id: cycleId },
    });
    return cycle.effectif_initial - (mortaliteCumulee || 0);
  }

  async calculerCoutRevientParPoulet(cycleId: string): Promise<number> {
    const coutTotal = await this.calculerCoutTotal(cycleId);
    const effectifVivant = await this.calculerEffectifVivant(cycleId);
    if (effectifVivant <= 0) return 0;
    return parseFloat((coutTotal / effectifVivant).toFixed(2));
  }

  async calculerMarge(cycleId: string): Promise<number> {
    const coutTotal = await this.calculerCoutTotal(cycleId);
    const totalVentes = await this.calculerTotalVentes(cycleId);
    return parseFloat((totalVentes - coutTotal).toFixed(2));
  }

  async calculerSeuilRentabilite(cycleId: string): Promise<number> {
    try {
      const coutTotal = await this.calculerCoutTotal(cycleId);

      // Utilise le prix moyen de vente réel (par poulet) quand des ventes
      // existent, sinon retombe sur le prix standard du paramétrage.
      const totalVentes = await this.calculerTotalVentes(cycleId);
      const nbPouletsVendus = await this.venteModel.sum('quantite', {
        where: {
          cycle_id: cycleId,
          statut_paiement: { [Op.ne]: 'annule' as const },
        },
      }) ?? 0;

      let prixMoyen = 0;
      if (nbPouletsVendus > 0 && totalVentes > 0) {
        prixMoyen = totalVentes / nbPouletsVendus;
      } else {
        const cycleFerme = await this.cycleModel.findByPk(cycleId, {
          attributes: ['ferme_id'],
        });
        const parametrage = await this.parametrageModel.findOne({
          where: { actif: true, ferme_id: cycleFerme?.ferme_id ?? undefined },
        });
        prixMoyen = parametrage?.prix_vente_standard ?? 0;
      }

      if (prixMoyen <= 0) return 0;
      return Math.ceil(coutTotal / prixMoyen);
    } catch (error) {
      return 0;
    }
  }

  async getFinances(id: string) {
    const cycle = await this.findOne(id);
    const effectifVivant = await this.calculerEffectifVivant(id);

    let coutTotal = 0;
    let totalVentes = 0;
    let marge = 0;
    let coutRevientParPoulet = 0;
    let seuilRentabilite = 0;

    try { coutTotal = await this.calculerCoutTotal(id); } catch { coutTotal = 0; }
    try { totalVentes = await this.calculerTotalVentes(id); } catch { totalVentes = 0; }
    try { marge = await this.calculerMarge(id); } catch { marge = 0; }
    try { coutRevientParPoulet = await this.calculerCoutRevientParPoulet(id); } catch { coutRevientParPoulet = 0; }
    try { seuilRentabilite = await this.calculerSeuilRentabilite(id); } catch { seuilRentabilite = 0; }

    return {
      cycle_id: cycle.id,
      numero_cycle: cycle.numero_cycle,
      cout_total: coutTotal,
      total_ventes: totalVentes,
      marge,
      cout_revient_par_poulet: coutRevientParPoulet,
      seuil_rentabilite: seuilRentabilite,
      effectif_vivant: effectifVivant,
    };
  }

  async getPerformance(id: string) {
    const cycle = await this.findOne(id);

    const [alimentConsomme, mortaliteCumulee] = await Promise.all([
      this.mouvementStockModel.sum('quantite', {
        where: { cycle_id: id, type_stock: 'aliment', sens: 'sortie' },
      }),
      this.mortaliteModel.sum('nombre', { where: { cycle_id: id } }),
    ]);

    const effectifInitial = Number(cycle.effectif_initial) || 0;
    const morts = mortaliteCumulee || 0;
    const effectifVivant = Math.max(effectifInitial - morts, 0);

    const poidsInitialG = Number(cycle.poids_initial_g) || 40;
    const poidsMoyenFinalKg =
      Number(cycle.poids_moyen_final_kg) > 0
        ? Number(cycle.poids_moyen_final_kg)
        : null;

    const alimentConsommeKg = parseFloat(Number(alimentConsomme || 0).toFixed(2));

    const poidsVifInitialKg = parseFloat(
      ((effectifInitial * poidsInitialG) / 1000).toFixed(2),
    );
    const poidsVifFinalKg =
      poidsMoyenFinalKg !== null
        ? parseFloat((effectifVivant * poidsMoyenFinalKg).toFixed(2))
        : null;
    const gainPoidsKg =
      poidsVifFinalKg !== null ? parseFloat((poidsVifFinalKg - poidsVifInitialKg).toFixed(2)) : null;

    // Jours d'élevage : de la réception à la clôture (ou à aujourd'hui si en cours)
    const dateFin =
      cycle.statut === 'cloture' && cycle.date_cloture
        ? new Date(cycle.date_cloture)
        : new Date();
    const joursElevage = Math.max(
      Math.floor(
        (dateFin.getTime() - new Date(cycle.date_reception).getTime()) / 86400000,
      ),
      0,
    );

    const gmqGJour =
      poidsMoyenFinalKg !== null && joursElevage > 0
        ? parseFloat(
            (((poidsMoyenFinalKg * 1000 - poidsInitialG) / joursElevage)).toFixed(1),
          )
        : null;

    const tauxSurviePct =
      effectifInitial > 0
        ? parseFloat(((effectifVivant / effectifInitial) * 100).toFixed(1))
        : 0;

    // IC : uniquement avec des données complètes et cohérentes
    const manques: string[] = [];
    if (alimentConsommeKg <= 0) {
      manques.push("Aucune distribution d'aliment enregistrée");
    }
    if (poidsMoyenFinalKg === null) {
      manques.push('Poids moyen final non renseigné');
    } else if (gainPoidsKg !== null && gainPoidsKg <= 0) {
      manques.push('Gain de poids nul ou négatif — vérifiez les poids saisis');
    }

    const icCalculable = manques.length === 0 && gainPoidsKg !== null && gainPoidsKg > 0;
    const icValeur = icCalculable
      ? parseFloat((alimentConsommeKg / gainPoidsKg!).toFixed(2))
      : null;

    return {
      cycle_id: cycle.id,
      numero_cycle: cycle.numero_cycle,
      statut: cycle.statut,
      effectif: {
        initial: effectifInitial,
        morts,
        vivant: effectifVivant,
      },
      poids_initial_g: poidsInitialG,
      poids_initial_source: cycle.poids_initial_source || 'default',
      poids_moyen_final_kg: poidsMoyenFinalKg,
      poids_final_source: poidsMoyenFinalKg !== null ? cycle.poids_final_source || 'pesee' : null,
      aliment_consomme_kg: alimentConsommeKg,
      poids_vif_initial_kg: poidsVifInitialKg,
      poids_vif_final_kg: poidsVifFinalKg,
      gain_poids_kg: gainPoidsKg,
      jours_elevage: joursElevage,
      gmq_g_jour: gmqGJour,
      taux_survie_pct: tauxSurviePct,
      ic: {
        calculable: icCalculable,
        valeur: icValeur,
        manques,
      },
      // Réservé aux pesées hebdomadaires : aliment distribué par
      // semaine + poids moyen mesuré.
      evolution_hebdo: await this.weighingsService.computeEvolutionHebdo(id),
    };
  }

  async getPesees(id: string) {
    return this.weighingsService.findByCycle(id);
  }

  async savePesee(id: string, dto: { semaine: number; poids_moyen_kg: number; date_pesee: string; id?: string }) {
    return this.weighingsService.upsert(id, dto);
  }

  async deletePesee(id: string, semaine: number) {
    return this.weighingsService.remove(id, semaine);
  }
}
