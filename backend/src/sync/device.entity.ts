import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';

@Table({ tableName: 'devices', timestamps: true })
export class Device extends Model {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  /** Ferme proprietaire de la donnee (cloisonnement multi-fermes). */
  @Column({ type: DataType.UUID, allowNull: true })
  declare ferme_id: string | null;

  @Column({ type: DataType.TEXT, allowNull: false, unique: true })
  declare device_id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare user_id: string;

  @Column({ type: DataType.DATE, allowNull: false })
  declare last_seen_at: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  declare last_sync_at: Date | null;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare pending_count: number;

  @CreatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare created_at: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare updated_at: Date;
}
