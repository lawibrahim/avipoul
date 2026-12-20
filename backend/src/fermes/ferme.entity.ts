import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';

/**
 * Ferme (exploitation) : racine du cloisonnement des donnees.
 * Un compte de ferme (admin, comptable, employe) appartient a une seule ferme ;
 * le superadmin plateforme n'appartient a aucune ferme.
 */
@Table({ tableName: 'fermes', timestamps: true, paranoid: true })
export class Ferme extends Model {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare nom: string;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  declare actif: boolean;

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
