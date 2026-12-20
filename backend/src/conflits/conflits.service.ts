import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import { Conflit } from './conflit.entity.js';
import { User } from '../auth/user.entity.js';
import { CreateConflitDto } from './dto/create-conflit.dto.js';
import { AppLogger } from '../logger/logger.service.js';

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS conflits (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    entity text NOT NULL,
    record_id text NOT NULL,
    field text NOT NULL,
    local_value jsonb,
    server_value jsonb,
    local_updated_at timestamptz,
    server_updated_at timestamptz,
    local_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    server_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    ferme_id uuid REFERENCES fermes(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )
`;

@Injectable()
export class ConflitsService implements OnModuleInit {
  constructor(
    @InjectModel(Conflit)
    private readonly conflitModel: typeof Conflit,
  ) {}

  async onModuleInit() {
    const sequelize = this.conflitModel.sequelize;
    if (!sequelize) return;
    try {
      await sequelize.query(CREATE_TABLE_SQL);
      await sequelize.query(`
        ALTER TABLE conflits
          ADD COLUMN IF NOT EXISTS local_user_id uuid REFERENCES users(id) ON DELETE SET NULL
      `);
      await sequelize.query(`
        ALTER TABLE conflits
          ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id)
      `);
      await sequelize.query(`
        DROP INDEX IF EXISTS conflits_dedup_key
      `);
      await sequelize.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS conflits_dedup_key
          ON conflits (entity, record_id, field)
      `);
      await sequelize.query(`
        CREATE INDEX IF NOT EXISTS conflits_record_idx
          ON conflits (entity, record_id)
      `);
    } catch {
      AppLogger.error('Création de la table conflits échouée', undefined, 'Conflits');
    }
  }

  async findAll(fermeId: string) {
    return this.conflitModel.findAll({
      where: { ferme_id: fermeId },
      include: [
        {
          model: User,
          as: 'serverUser',
          attributes: ['id', 'nom', 'prenom'],
        },
        {
          model: User,
          as: 'localUser',
          attributes: ['id', 'nom', 'prenom'],
        },
      ],
      order: [['created_at', 'DESC']],
    });
  }

  async createMany(items: CreateConflitDto[], fermeId: string) {
    const sequelize = this.conflitModel.sequelize;
    if (!sequelize || items.length === 0) return { inserted: 0 };

    let inserted = 0;
    for (const item of items) {
      try {
        const [, metadata] = await sequelize.query(
          `
          INSERT INTO conflits
            (entity, record_id, field, local_value, server_value,
             local_updated_at, server_updated_at, local_user_id, server_user_id, ferme_id, created_at, updated_at)
          VALUES
            (:entity, :recordId, :field, :localValue::jsonb, :serverValue::jsonb,
             :localUpdatedAt, :serverUpdatedAt, :localUserId, :serverUserId, :fermeId, now(), now())
          ON CONFLICT DO NOTHING
          `,
          {
            type: QueryTypes.INSERT,
            replacements: {
              entity: item.entity,
              recordId: item.recordId,
              field: item.field,
              localValue: JSON.stringify(item.localValue ?? null),
              serverValue: JSON.stringify(item.serverValue ?? null),
              localUpdatedAt: item.localUpdatedAt ?? null,
              serverUpdatedAt: item.serverUpdatedAt ?? null,
              localUserId: item.localUserId ?? null,
              serverUserId: item.serverUserId ?? null,
              fermeId,
            },
          },
        );
        const count =
          typeof metadata === 'number'
            ? metadata
            : Number((metadata as { rowCount?: number } | null)?.rowCount ?? 0);
        inserted += Number.isFinite(count) ? count : 0;
      } catch {
        AppLogger.error('Insertion de conflits échouée', undefined, 'Conflits');
      }
    }
    return { inserted };
  }
}
