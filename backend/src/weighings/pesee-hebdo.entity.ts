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
import { Cycle } from '../cycles/cycle.entity.js';

@Table({ tableName: 'pesees_hebdomadaires', timestamps: false })
export class PeseeHebdo extends Model {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  @ForeignKey(() => Cycle)
  @Column({ type: DataType.UUID, allowNull: false, onDelete: 'CASCADE' })
  declare cycle_id: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare semaine: number;

  @Column({ type: DataType.DECIMAL(6, 3), allowNull: false })
  declare poids_moyen_kg: number;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  declare date_pesee: string;

  @BelongsTo(() => Cycle)
  cycle!: Cycle;

  @CreatedAt
  @Column({ type: DataType.DATE, allowNull: false, defaultValue: DataType.NOW })
  declare created_at: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, allowNull: false, defaultValue: DataType.NOW })
  declare updated_at: Date;
}
