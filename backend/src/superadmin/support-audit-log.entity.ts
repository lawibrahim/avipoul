import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  CreatedAt,
} from 'sequelize-typescript';

/**
 * Journal des acces support du superadmin : qui, pour quelle ferme, quelle
 * section et quel motif. Ecrit a chaque consultation support, jamais modifie.
 */
@Table({ tableName: 'support_audit_logs', timestamps: false })
export class SupportAuditLog extends Model {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare superadmin_id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare ferme_id: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare action: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare motif: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare section: string;

  @CreatedAt
  @Column({ type: DataType.DATE, allowNull: false, defaultValue: DataType.NOW })
  declare created_at: Date;
}
