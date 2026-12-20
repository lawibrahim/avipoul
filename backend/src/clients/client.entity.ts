import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  HasMany,
  BelongsTo,
  ForeignKey,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Vente } from '../ventes/vente.entity.js';
import { User } from '../auth/user.entity.js';

@Table({ tableName: 'clients', timestamps: true, paranoid: true })
export class Client extends Model {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  /** Ferme proprietaire de la donnee (cloisonnement multi-fermes). */
  @Column({ type: DataType.UUID, allowNull: true })
  declare ferme_id: string | null;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare nom: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
    defaultValue: 'menage',
  })
  declare type_client: 'menage' | 'restaurant' | 'hotel' | 'boucherie' | 'revendeur';

  @Column({ type: DataType.TEXT, allowNull: true })
  declare contact: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  declare email: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  declare adresse: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  declare notes: string | null;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true, onDelete: 'SET NULL' })
  declare updated_by: string | null;

  @HasMany(() => Vente)
  ventes!: Vente[];

  @BelongsTo(() => User)
  updatedBy!: User;

  @CreatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare created_at: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare updated_at: Date;

  @DeletedAt
  @Column({ type: DataType.DATE, allowNull: true })
  declare deleted_at: Date | null;
}
