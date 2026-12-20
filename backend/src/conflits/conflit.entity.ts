import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  BelongsTo,
  ForeignKey,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { User } from '../auth/user.entity.js';

@Table({ tableName: 'conflits', timestamps: true })
export class Conflit extends Model {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  /** Ferme proprietaire de la donnee (cloisonnement multi-fermes). */
  @Column({ type: DataType.UUID, allowNull: true })
  declare ferme_id: string | null;

  @Column({ type: DataType.STRING(50), allowNull: false })
  declare entity: string;

  @Column({ type: DataType.STRING, allowNull: false })
  declare record_id: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  declare field: string;

  @Column({ type: DataType.JSONB, allowNull: true })
  declare local_value: unknown;

  @Column({ type: DataType.JSONB, allowNull: true })
  declare server_value: unknown;

  @Column({ type: DataType.DATE, allowNull: true })
  declare local_updated_at: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare server_updated_at: Date | null;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true, onDelete: 'SET NULL' })
  declare local_user_id: string | null;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true, onDelete: 'SET NULL' })
  declare server_user_id: string | null;

  @BelongsTo(() => User, 'server_user_id')
  serverUser!: User;

  @BelongsTo(() => User, 'local_user_id')
  localUser!: User;

  @CreatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare created_at: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare updated_at: Date;
}
