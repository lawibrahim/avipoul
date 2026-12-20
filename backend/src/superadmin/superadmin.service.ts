import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Ferme } from '../fermes/ferme.entity.js';
import { User } from '../auth/user.entity.js';
import { Cycle } from '../cycles/cycle.entity.js';
import { Vente } from '../ventes/vente.entity.js';
import { ProduitVeterinaire } from '../stocks/produit-veterinaire.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { Alerte } from '../alertes/alerte.entity.js';
import { Depense } from '../finances/depense.entity.js';
import { SupportAuditLog } from './support-audit-log.entity.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import {
  isSupportSection,
  type SupportAccessDto,
  type SupportSection,
} from './dto/support-access.dto.js';

const ADMIN_ATTRIBUTES = [
  'id',
  'nom',
  'prenom',
  'email',
  'actif',
  'role',
  'created_at',
  'ferme_id',
];

/** Champs support utilisateurs : jamais password_hash ni token. */
const SUPPORT_USER_ATTRIBUTES = [
  'id',
  'nom',
  'prenom',
  'email',
  'telephone',
  'adresse',
  'role',
  'actif',
  'ferme_id',
  'created_at',
];

const MAX_SUPPORT_ROWS = 200;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cles jamais renvoyees, meme si un modele les expose un jour. */
const SENSITIVE_KEY_RE =
  /(password|mot_de_passe|token|secret|hash|api_?key|cle_api|jwt|private_?key)/i;

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/**
 * Masquage recursif defensif : toute valeur portee par une cle sensible est
 * remplacee. Les modeles Sequelize sont convertis en objets simples avant.
 */
function maskSensitive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(maskSensitive);
  }
  if (value !== null && typeof value === 'object') {
    const plain = (value as { toJSON?: () => unknown }).toJSON?.() ?? value;
    if (plain !== value) {
      return maskSensitive(plain);
    }
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(plain as Record<string, unknown>)) {
      output[key] = SENSITIVE_KEY_RE.test(key) ? 'masqué' : maskSensitive(entry);
    }
    return output;
  }
  return value;
}

@Injectable()
export class SuperadminService {
  constructor(
    @InjectModel(Ferme) private readonly fermeModel: typeof Ferme,
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(SupportAuditLog) private readonly auditModel: typeof SupportAuditLog,
    @InjectModel(Cycle) private readonly cycleModel: typeof Cycle,
    @InjectModel(Vente) private readonly venteModel: typeof Vente,
    @InjectModel(ProduitVeterinaire) private readonly produitModel: typeof ProduitVeterinaire,
    @InjectModel(MouvementStock) private readonly mouvementModel: typeof MouvementStock,
    @InjectModel(Alerte) private readonly alerteModel: typeof Alerte,
    @InjectModel(Depense) private readonly depenseModel: typeof Depense,
  ) {}

  async getOverview() {
    const [
      fermesTotal,
      fermesActives,
      adminsTotal,
      comptesActifs,
      comptesInactifs,
      dernieresFermes,
      derniersAdmins,
    ] = await Promise.all([
      this.fermeModel.count(),
      this.fermeModel.count({ where: { actif: true } }),
      this.userModel.count({ where: { role: 'admin' } }),
      this.userModel.count({ where: { actif: true } }),
      this.userModel.count({ where: { actif: false } }),
      this.fermeModel.findAll({ order: [['created_at', 'DESC']], limit: 5 }),
      this.userModel.findAll({
        where: { role: 'admin' },
        attributes: ADMIN_ATTRIBUTES,
        order: [['created_at', 'DESC']],
        limit: 5,
      }),
    ]);

    return {
      fermes_total: fermesTotal,
      fermes_actives: fermesActives,
      admins_total: adminsTotal,
      comptes_actifs: comptesActifs,
      comptes_inactifs: comptesInactifs,
      dernieres_fermes: dernieresFermes.map((ferme) => ferme.toJSON()),
      derniers_admins: derniersAdmins.map((admin) => admin.toJSON()),
    };
  }

  async findFermes() {
    const fermes = await this.fermeModel.findAll({ order: [['created_at', 'DESC']] });
    return this.withCounts(fermes);
  }

  async findFerme(id: string) {
    const ferme = await this.loadFerme(id);
    const [withCounts] = await this.withCounts([ferme]);
    return withCounts;
  }

  async findFermeAdmins(id: string) {
    await this.loadFerme(id);
    const admins = await this.userModel.findAll({
      where: { ferme_id: id, role: 'admin' },
      attributes: ADMIN_ATTRIBUTES,
      order: [['nom', 'ASC']],
    });
    return admins.map((admin) => admin.toJSON());
  }

  /**
   * Acces support en lecture seule : motif et section obligatoires, champs
   * sensibles masques, consultation journalisee dans support_audit_logs.
   */
  async requestSupportAccess(
    fermeId: string,
    dto: SupportAccessDto,
    actor: AuthenticatedUser,
  ) {
    const ferme = await this.loadFerme(fermeId);
    // Validation explicite : ne jamais dependre du seul ValidationPipe.
    const motif = (dto?.motif ?? '').trim();
    if (motif.length < 10 || motif.length > 500) {
      throw new BadRequestException('Le motif doit contenir entre 10 et 500 caractères');
    }
    if (!isSupportSection(dto.section)) {
      throw new BadRequestException('Section support invalide');
    }
    const { data, total } = await this.collectSupportData(ferme.id, dto.section);

    await this.auditModel.create({
      superadmin_id: actor.id,
      ferme_id: ferme.id,
      action: 'support_access',
      motif,
      section: dto.section,
    });

    return {
      ferme: { id: ferme.id, nom: ferme.nom },
      section: dto.section,
      motif,
      data: maskSensitive(data),
      total,
    };
  }

  async getSupportAudit(limitRaw?: string, offsetRaw?: string) {
    // Pagination serveur : 200 entrees maximum par page (limite documentee).
    const limit = Math.min(Math.max(Number(limitRaw) || MAX_SUPPORT_ROWS, 1), MAX_SUPPORT_ROWS);
    const offset = Math.max(Number(offsetRaw) || 0, 0);
    const logs = await this.auditModel.findAll({
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    if (logs.length === 0) {
      return [];
    }
    const superadminIds = [...new Set(logs.map((log) => log.superadmin_id))];
    const fermeIds = [...new Set(logs.map((log) => log.ferme_id))];
    const [superadmins, fermes] = await Promise.all([
      this.userModel.findAll({
        where: { id: { [Op.in]: superadminIds } },
        attributes: ['id', 'nom', 'email'],
      }),
      this.fermeModel.findAll({
        where: { id: { [Op.in]: fermeIds } },
        attributes: ['id', 'nom'],
      }),
    ]);
    const superadminById = new Map(superadmins.map((user) => [user.id, user]));
    const fermeById = new Map(fermes.map((ferme) => [ferme.id, ferme]));

    return logs.map((log) => {
      const superadmin = superadminById.get(log.superadmin_id);
      const ferme = fermeById.get(log.ferme_id);
      return {
        id: log.id,
        superadmin_id: log.superadmin_id,
        superadmin_nom: superadmin?.nom,
        superadmin_email: superadmin?.email,
        ferme_id: log.ferme_id,
        ferme_nom: ferme?.nom,
        action: log.action,
        motif: log.motif,
        section: log.section,
        created_at: log.created_at,
      };
    });
  }

  private async loadFerme(id: string): Promise<Ferme> {
    if (!isUuid(id)) {
      throw new NotFoundException(`Ferme #${id} non trouvée`);
    }
    const ferme = await this.fermeModel.findByPk(id);
    if (!ferme) {
      throw new NotFoundException(`Ferme #${id} non trouvée`);
    }
    return ferme;
  }

  private async withCounts(fermes: Ferme[]) {
    const ids = fermes.map((ferme) => ferme.id);
    if (ids.length === 0) {
      return [];
    }
    const [users, cycles] = await Promise.all([
      this.userModel.findAll({
        attributes: ['ferme_id', 'role'],
        where: { ferme_id: { [Op.in]: ids } },
      }),
      this.cycleModel.findAll({
        attributes: ['ferme_id'],
        where: { ferme_id: { [Op.in]: ids } },
      }),
    ]);

    const utilisateursCount = new Map<string, number>();
    const adminsCount = new Map<string, number>();
    for (const user of users) {
      const fermeId = user.ferme_id as string;
      utilisateursCount.set(fermeId, (utilisateursCount.get(fermeId) ?? 0) + 1);
      if (user.role === 'admin') {
        adminsCount.set(fermeId, (adminsCount.get(fermeId) ?? 0) + 1);
      }
    }
    const cyclesCount = new Map<string, number>();
    for (const cycle of cycles) {
      const fermeId = cycle.ferme_id as string;
      cyclesCount.set(fermeId, (cyclesCount.get(fermeId) ?? 0) + 1);
    }

    return fermes.map((ferme) => ({
      ...ferme.toJSON(),
      admins_count: adminsCount.get(ferme.id) ?? 0,
      utilisateurs_count: utilisateursCount.get(ferme.id) ?? 0,
      cycles_count: cyclesCount.get(ferme.id) ?? 0,
    }));
  }

  private async cycleIds(fermeId: string): Promise<string[]> {
    const cycles = await this.cycleModel.findAll({
      attributes: ['id'],
      where: { ferme_id: fermeId },
    });
    return cycles.map((cycle) => cycle.id);
  }

  private async collectSupportData(
    fermeId: string,
    section: SupportSection,
  ): Promise<{ data: unknown; total: number }> {
    if (section === 'utilisateurs') {
      const { rows, count } = await this.userModel.findAndCountAll({
        where: { ferme_id: fermeId },
        attributes: SUPPORT_USER_ATTRIBUTES,
        order: [['created_at', 'DESC']],
        limit: MAX_SUPPORT_ROWS,
      });
      return { data: rows.map((row) => row.toJSON()), total: count };
    }

    if (section === 'cycles') {
      const { rows, count } = await this.cycleModel.findAndCountAll({
        where: { ferme_id: fermeId },
        order: [['created_at', 'DESC']],
        limit: MAX_SUPPORT_ROWS,
      });
      return { data: rows.map((row) => row.toJSON()), total: count };
    }

    if (section === 'alertes') {
      const { rows, count } = await this.alerteModel.findAndCountAll({
        where: { ferme_id: fermeId },
        order: [['created_at', 'DESC']],
        limit: MAX_SUPPORT_ROWS,
      });
      return { data: rows.map((row) => row.toJSON()), total: count };
    }

    const cycleIds = await this.cycleIds(fermeId);

    if (section === 'ventes') {
      if (cycleIds.length === 0) return { data: [], total: 0 };
      const { rows, count } = await this.venteModel.findAndCountAll({
        where: { cycle_id: { [Op.in]: cycleIds } },
        order: [['date', 'DESC']],
        limit: MAX_SUPPORT_ROWS,
      });
      return { data: rows.map((row) => row.toJSON()), total: count };
    }

    if (section === 'stocks') {
      const [produits, mouvements] = await Promise.all([
        this.produitModel.findAndCountAll({
          where: { ferme_id: fermeId },
          order: [['nom', 'ASC']],
          limit: MAX_SUPPORT_ROWS,
        }),
        cycleIds.length === 0
          ? Promise.resolve({ rows: [], count: 0 })
          : this.mouvementModel.findAndCountAll({
              where: { cycle_id: { [Op.in]: cycleIds } },
              order: [['date', 'DESC']],
              limit: MAX_SUPPORT_ROWS,
            }),
      ]);
      return {
        data: {
          produits_veterinaires: produits.rows.map((row) => row.toJSON()),
          mouvements_stock: mouvements.rows.map((row) => row.toJSON()),
        },
        total: produits.count + mouvements.count,
      };
    }

    // finances
    if (cycleIds.length === 0) return { data: { depenses: [] }, total: 0 };
    const depenses = await this.depenseModel.findAndCountAll({
      where: { cycle_id: { [Op.in]: cycleIds } },
      order: [['date', 'DESC']],
      limit: MAX_SUPPORT_ROWS,
    });
    return {
      data: { depenses: depenses.rows.map((row) => row.toJSON()) },
      total: depenses.count,
    };
  }
}
