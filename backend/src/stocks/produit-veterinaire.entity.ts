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
import { Cycle } from '../cycles/cycle.entity.js';

@Table({ tableName: 'produits_veterinaires', timestamps: true })
export class ProduitVeterinaire extends Model {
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
    defaultValue: 'vaccin',
  })
  declare type_produit: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  declare quantite_stock: number;

  @Column({ type: DataType.TEXT, allowNull: false, defaultValue: 'dose' })
  declare unite: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  declare seuil_alerte: number;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  declare date_peremption: string | null;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  declare prix_unitaire: number;

  @Column({ type: DataType.TEXT, allowNull: false, defaultValue: '' })
  declare fournisseur: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true, onDelete: 'SET NULL' })
  declare created_by: string | null;

  @BelongsTo(() => User, 'created_by')
  creator!: User;

  @ForeignKey(() => Cycle)
  @Column({ type: DataType.UUID, allowNull: true, onDelete: 'SET NULL' })
  declare cycle_id: string | null;

  @BelongsTo(() => Cycle)
  cycle!: Cycle;

  @ForeignKey(() => Cycle)
  @Column({ type: DataType.UUID, allowNull: true, onDelete: 'SET NULL' })
  declare cycle_achat_id: string | null;

  @BelongsTo(() => Cycle, 'cycle_achat_id')
  cycle_achat!: Cycle;

  @CreatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare created_at: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, allowNull: false })
  declare updated_at: Date;
}
