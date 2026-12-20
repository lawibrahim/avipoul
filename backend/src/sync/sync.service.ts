import { Injectable, OnModuleInit, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Device } from './device.entity.js';
import { User } from '../auth/user.entity.js';
import { Vente } from '../ventes/vente.entity.js';
import { MouvementStock } from '../stocks/mouvement-stock.entity.js';
import { Mortalite } from '../sante/mortalite.entity.js';
import { Depense } from '../finances/depense.entity.js';
import { Vaccination } from '../sante/vaccination.entity.js';
import { AppLogger } from '../logger/logger.service.js';

const GRACE_MINUTES = Number(process.env.SYNC_GRACE_MINUTES || 30);
export const SYNC_GRACE_MS = GRACE_MINUTES * 60 * 1000;

export interface AppareilEnRetard {
  user_id: string;
  nom: string;
  prenom: string;
  device_id: string;
  last_sync_at: Date | null;
  last_seen_at: Date;
}

@Injectable()
export class SyncService implements OnModuleInit {
  constructor(
    @InjectModel(Device)
    private readonly deviceModel: typeof Device,
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Vente)
    private readonly venteModel: typeof Vente,
    @InjectModel(MouvementStock)
    private readonly mouvementModel: typeof MouvementStock,
    @InjectModel(Mortalite)
    private readonly mortaliteModel: typeof Mortalite,
    @InjectModel(Depense)
    private readonly depenseModel: typeof Depense,
    @InjectModel(Vaccination)
    private readonly vaccinationModel: typeof Vaccination,
  ) {}

  async onModuleInit() {
    // La table est créée de façon idempotente au démarrage (pas d'infrastructure
    // de migrations dans ce projet, synchronize est désactivé).
    const sequelize = Device.sequelize;
    if (!sequelize) return;
    try {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS devices (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          device_id text NOT NULL UNIQUE,
          user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          last_seen_at timestamptz NOT NULL DEFAULT now(),
          last_sync_at timestamptz,
          pending_count integer NOT NULL DEFAULT 0,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
    } catch {
      AppLogger.error('Création de la table devices échouée', undefined, 'Sync');
    }
  }

  async heartbeat(deviceId: string, userId: string, pending: number, fermeId: string) {
    const now = new Date();
    const count = Math.max(0, Math.floor(Number(pending) || 0));
    const existing = await this.deviceModel.findOne({
      where: { device_id: deviceId },
    });
    if (existing) {
      if (existing.user_id !== userId) {
        // Un appareil ne change jamais de proprietaire via un simple heartbeat.
        throw new ForbiddenException('Appareil déjà associé à un autre compte');
      }
      await existing.update({
        ferme_id: fermeId,
        last_seen_at: now,
        last_sync_at: count <= 0 ? now : existing.last_sync_at,
        pending_count: count,
      });
      return existing;
    }
    return this.deviceModel.create({
      device_id: deviceId,
      user_id: userId,
      ferme_id: fermeId,
      last_seen_at: now,
      last_sync_at: count <= 0 ? now : null,
      pending_count: count,
    });
  }

  /**
   * Appareils "en retard" pour un cycle : utilisateurs qui ont créé ou validé
   * des données de ce cycle et dont AUCUN appareil n'a synchronisé récemment.
   * La clôture est bloquée tant qu'il en reste, car un appareil hors-ligne
   * peut détenir des actions non remontées. Une seule identité d'appareil
   * obsolète (réinstallation, stockage vidé, autre navigateur) ne doit pas
   * bloquer un utilisateur dont l'appareil actuel est à jour.
   */
  async appareilsEnRetard(
    cycleId: string,
    cycleCreatorId?: string | null,
  ): Promise<AppareilEnRetard[]> {
    const seuil = new Date(Date.now() - SYNC_GRACE_MS);
    const userIds = new Set<string>();
    if (cycleCreatorId) userIds.add(cycleCreatorId);

    const [ventes, mouvements, mortalites, depenses, vaccinations] =
      await Promise.all([
        this.venteModel.findAll({
          where: { cycle_id: cycleId },
          attributes: ['created_by', 'valide_par'],
          raw: true,
        }),
        this.mouvementModel.findAll({
          where: { cycle_id: cycleId },
          attributes: ['created_by', 'valide_par'],
          raw: true,
        }),
        this.mortaliteModel.findAll({
          where: { cycle_id: cycleId },
          attributes: ['created_by', 'valide_par'],
          raw: true,
        }),
        this.depenseModel.findAll({
          where: { cycle_id: cycleId },
          attributes: ['created_by'],
          raw: true,
        }),
        this.vaccinationModel.findAll({
          where: { cycle_id: cycleId },
          attributes: ['created_by'],
          raw: true,
        }),
      ]);

    for (const rows of [ventes, mouvements, mortalites, depenses, vaccinations]) {
      for (const r of rows as Array<{ created_by?: string | null; valide_par?: string | null }>) {
        if (r.created_by) userIds.add(r.created_by);
        if (r.valide_par) userIds.add(r.valide_par);
      }
    }

    if (userIds.size === 0) return [];

    const [devices, users] = await Promise.all([
      this.deviceModel.findAll({
        where: { user_id: { [Op.in]: Array.from(userIds) } },
      }),
      this.userModel.findAll({
        where: { id: { [Op.in]: Array.from(userIds) } },
        attributes: ['id', 'nom', 'prenom'],
        raw: true,
      }),
    ]);

    const userMap = new Map<string, { nom: string; prenom: string }>();
    for (const u of users as Array<{ id: string; nom: string; prenom: string }>) {
      userMap.set(u.id, { nom: u.nom, prenom: u.prenom ?? '' });
    }

    const tempsSync = (a: AppareilEnRetard): number =>
      a.last_sync_at ? a.last_sync_at.getTime() : -1;

    const dernierSyncParUser = new Map<string, AppareilEnRetard>();
    for (const d of devices) {
      const u = userMap.get(d.user_id) ?? { nom: '', prenom: '' };
      const candidat: AppareilEnRetard = {
        user_id: d.user_id,
        nom: u.nom,
        prenom: u.prenom,
        device_id: d.device_id,
        last_sync_at: d.last_sync_at,
        last_seen_at: d.last_seen_at,
      };
      const actuel = dernierSyncParUser.get(d.user_id);
      if (
        !actuel ||
        tempsSync(candidat) > tempsSync(actuel) ||
        (tempsSync(candidat) === tempsSync(actuel) &&
          candidat.last_seen_at > actuel.last_seen_at)
      ) {
        dernierSyncParUser.set(d.user_id, candidat);
      }
    }

    return Array.from(dernierSyncParUser.values()).filter(
      (a) => !a.last_sync_at || a.last_sync_at < seuil,
    );
  }
}
