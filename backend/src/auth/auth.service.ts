import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import bcrypt from 'bcryptjs';
import { UniqueConstraintError } from 'sequelize';
import { User } from './user.entity.js';
import { Ferme } from '../fermes/ferme.entity.js';
import { RegisterFermeAdminDto } from './dto/register-ferme-admin.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { CreateUtilisateurDto } from './dto/create-utilisateur.dto.js';
import { AppLogger } from '../logger/logger.service.js';
import {
  SUPERADMIN_ROLE,
  isFermeManagedRole,
  isUserRole,
} from '../common/constants.js';
import { computePasswordVersion } from './token-version.js';
import type { AuthenticatedUser } from './authenticated-user.js';

/** Champs utilises pour la verification d'un id dans une ferme (interne). */
const INTERNAL_USER_ATTRIBUTES = [
  'id',
  'nom',
  'prenom',
  'email',
  'telephone',
  'adresse',
  'password_hash',
  'role',
  'actif',
  'ferme_id',
  'created_at',
  'updated_at',
];

/** Champs renvoyes au client : jamais password_hash. */
const SAFE_USER_ATTRIBUTES = [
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
  'updated_at',
];

export interface PublicUser {
  id: string;
  nom: string;
  prenom: string | null;
  email: string;
  telephone: string | null;
  adresse: string | null;
  role: string;
  actif: boolean;
  ferme_id: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Ferme)
    private readonly fermeModel: typeof Ferme,
    @Inject(JwtService) private readonly jwtService: JwtService,
  ) {}

  /**
   * Inscription publique : cree la ferme et son premier admin dans une seule
   * transaction. Le role et la ferme ne viennent jamais du client.
   */
  async registerFermeAdmin(dto: RegisterFermeAdminDto) {
    if (!dto?.email || !dto?.mot_de_passe || !dto?.nom || !dto?.nom_ferme?.trim()) {
      throw new BadRequestException('Tous les champs obligatoires doivent être remplis');
    }
    // Decision proprietaire (2026-12-19) : prenom obligatoire a l'inscription.
    // L'heritage de `@IsOptional` dans RegisterDto rend la validation DTO seule
    // insuffisante : la garantie est ici.
    if (typeof dto.prenom !== 'string' || dto.prenom.trim() === '') {
      throw new BadRequestException("Le prénom est obligatoire à l'inscription");
    }
    const exists = await this.userModel.findOne({ where: { email: dto.email } });
    if (exists) {
      throw new ConflictException('Un compte avec cet email existe déjà');
    }

    const sequelize = this.userModel.sequelize;
    if (!sequelize) {
      throw new Error('Connexion base de données indisponible');
    }

    const hash = await bcrypt.hash(dto.mot_de_passe, 10);

    try {
      const created = await sequelize.transaction(async (transaction) => {
        const ferme = await this.fermeModel.create(
          { nom: dto.nom_ferme.trim(), actif: true },
          { transaction },
        );
        const user = await this.userModel.create(
          {
            nom: dto.nom,
            prenom: dto.prenom.trim(),
            email: dto.email,
            telephone: dto.telephone,
            adresse: dto.adresse,
            password_hash: hash,
            role: 'admin',
            ferme_id: ferme.id,
          },
          { transaction },
        );
        return { ferme, user };
      });

      AppLogger.auth('Ferme et admin créés', {
        userId: created.user.id,
        fermeId: created.ferme.id,
      });

      return {
        token: this.signToken(created.user),
        utilisateur: this.toPublicUser(created.user),
        ferme: { id: created.ferme.id, nom: created.ferme.nom },
      };
    } catch (err) {
      if (err instanceof UniqueConstraintError) {
        throw new ConflictException('Un compte avec cet email existe déjà');
      }
      throw err;
    }
  }

  /**
   * Creation d'un utilisateur par un admin de ferme : seuls `employe` et
   * `comptable` sont attribuables, toujours dans la ferme de l'admin.
   */
  async createUtilisateur(dto: CreateUtilisateurDto, actor: AuthenticatedUser) {
    const fermeId = this.requireFerme(actor);
    if (!dto?.email || !dto?.mot_de_passe || !dto?.nom) {
      throw new BadRequestException('Tous les champs obligatoires doivent être remplis');
    }
    const role = dto.role ?? 'employe';
    if (!isFermeManagedRole(role)) {
      throw new ForbiddenException(
        'Un admin de ferme ne peut attribuer que les rôles employé ou comptable',
      );
    }
    const exists = await this.userModel.findOne({ where: { email: dto.email } });
    if (exists) {
      throw new ConflictException('Un compte avec cet email existe déjà');
    }

    const hash = await bcrypt.hash(dto.mot_de_passe, 10);
    try {
      const user = await this.userModel.create({
        nom: dto.nom,
        prenom: dto.prenom,
        email: dto.email,
        telephone: dto.telephone,
        adresse: dto.adresse,
        password_hash: hash,
        role,
        ferme_id: fermeId,
      });
      AppLogger.auth('Utilisateur créé', { userId: user.id, role: user.role });
      return this.toPublicUser(user);
    } catch (err) {
      if (err instanceof UniqueConstraintError) {
        throw new ConflictException('Un compte avec cet email existe déjà');
      }
      throw err;
    }
  }

  async login(dto: LoginDto) {
    try {
      if (!dto?.email || !dto?.mot_de_passe) {
        throw new BadRequestException('Email et mot de passe requis');
      }
      AppLogger.auth('Tentative de connexion');

      const user = await this.userModel.findOne({
        where: { email: dto.email },
      });
      if (!user) {
        AppLogger.auth('Échec connexion — utilisateur introuvable');
        throw new UnauthorizedException('Email ou mot de passe incorrect');
      }

      AppLogger.auth('Utilisateur trouvé', { userId: user.id, actif: user.actif, role: user.role });

      if (!user.actif) {
        AppLogger.auth('Échec connexion — compte désactivé', { userId: user.id });
        throw new UnauthorizedException('Compte désactivé');
      }

      // Un compte de ferme sans ferme (ou un superadmin avec ferme) est un
      // etat incoherent : refus explicite plutot qu'acces partiel.
      if (user.role === SUPERADMIN_ROLE && user.ferme_id) {
        throw new UnauthorizedException('Compte superadmin invalide');
      }
      if (user.role !== SUPERADMIN_ROLE && !user.ferme_id) {
        throw new UnauthorizedException('Compte non rattaché à une ferme');
      }
      // Une ferme desactivee bloque tous ses comptes (superadmin excepte).
      if (user.ferme_id) {
        const ferme = await this.fermeModel.findByPk(user.ferme_id, {
          attributes: ['id', 'actif'],
        });
        if (!ferme || !ferme.actif) {
          throw new UnauthorizedException('Ferme inactive ou introuvable');
        }
      }

      AppLogger.auth('Comparaison mot de passe', { userId: user.id });
      const valid = await bcrypt.compare(dto.mot_de_passe, user.password_hash);
      AppLogger.auth('Résultat comparaison', { userId: user.id, valid });

      if (!valid) {
        AppLogger.auth('Échec connexion — mot de passe incorrect', { userId: user.id });
        throw new UnauthorizedException('Email ou mot de passe incorrect');
      }

      AppLogger.auth('Connexion réussie', { userId: user.id, role: user.role });

      const token = this.signToken(user);
      return {
        token,
        utilisateur: this.toPublicUser(user),
      };
    } catch (err) {
      if (err instanceof UnauthorizedException || err instanceof BadRequestException) throw err;
      AppLogger.error('Erreur inattendue lors de la connexion', undefined, 'AuthService');
      throw err;
    }
  }

  async getProfile(userId: string) {
    const user = await this.userModel.findByPk(userId, {
      attributes: SAFE_USER_ATTRIBUTES,
    });
    if (!user) {
      throw new UnauthorizedException('Utilisateur non trouvé');
    }
    // Contrat frontend (R-MULTI-FERMES-001-4) : ferme nommee pour un compte de
    // ferme, ferme null pour le superadmin plateforme.
    let ferme: { id: string; nom: string } | null = null;
    if (user.ferme_id) {
      const fermeRow = await this.fermeModel.findByPk(user.ferme_id, {
        attributes: ['id', 'nom'],
      });
      ferme = fermeRow ? { id: fermeRow.id, nom: fermeRow.nom } : null;
    }
    return {
      ...this.toPublicUser(user),
      created_at: user.created_at,
      updated_at: user.updated_at,
      ferme,
    };
  }

  /** Liste des comptes de la ferme de l'admin connecte uniquement. */
  async findAll(actor: AuthenticatedUser) {
    const fermeId = this.requireFerme(actor);
    return this.userModel.findAll({
      where: { ferme_id: fermeId },
      attributes: SAFE_USER_ATTRIBUTES,
      order: [['nom', 'ASC']],
    });
  }

  async findOne(id: string, actor: AuthenticatedUser) {
    const user = await this.findFermeUser(id, actor);
    return this.toPublicUser(user);
  }

  async update(
    id: string,
    dto: Partial<{
      nom: string;
      prenom?: string;
      email: string;
      telephone?: string;
      adresse?: string;
      role: string;
      actif: boolean;
    }>,
    actor: AuthenticatedUser,
  ) {
    const user = await this.findFermeUser(id, actor);

    if (dto.role !== undefined) {
      if (!isUserRole(dto.role)) {
        throw new BadRequestException('Rôle invalide');
      }
      // Un admin de ferme ne peut jamais promouvoir vers admin/superadmin ;
      // renvoyer le role deja porte (no-op) reste tolere.
      if (dto.role !== user.role && !isFermeManagedRole(dto.role)) {
        throw new ForbiddenException(
          'Un admin de ferme ne peut attribuer que les rôles employé ou comptable',
        );
      }
    }

    const nom = dto.nom as string | null | undefined;
    if (nom !== undefined && (nom === null || nom.trim() === '')) {
      throw new BadRequestException('Le nom ne peut pas être vide');
    }
    const email = dto.email as string | null | undefined;
    if (email !== undefined && (email === null || email.trim() === '')) {
      throw new BadRequestException("L'email ne peut pas être vide");
    }
    for (const key of ['prenom', 'telephone', 'adresse'] as const) {
      if (dto[key] === null) {
        throw new BadRequestException(`Le champ ${key} ne peut pas être null`);
      }
    }

    const updateData: Record<string, unknown> = {};
    if (dto.nom !== undefined) updateData.nom = dto.nom;
    if (dto.prenom !== undefined) updateData.prenom = dto.prenom;
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.telephone !== undefined) updateData.telephone = dto.telephone;
    if (dto.adresse !== undefined) updateData.adresse = dto.adresse;
    if (dto.role !== undefined) updateData.role = dto.role;
    if (dto.actif !== undefined) updateData.actif = dto.actif;

    try {
      await user.update(updateData);
    } catch (err) {
      if (err instanceof UniqueConstraintError) {
        throw new ConflictException('Un compte avec cet email existe déjà');
      }
      throw err;
    }
    return this.toPublicUser(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    AppLogger.auth('Tentative de changement de mot de passe', { userId });

    const user = await this.userModel.findByPk(userId);
    if (!user) {
      throw new NotFoundException('Utilisateur non trouvé');
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      AppLogger.auth('Échec changement mdp — ancien mot de passe incorrect', { userId });
      throw new UnauthorizedException('Mot de passe actuel incorrect');
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await user.update({ password_hash: hash });

    // Le hash a change : tous les tokens emis avant sont revoques
    // (voir token-version.ts et jwt.strategy.ts).
    AppLogger.auth('Mot de passe modifié avec succès', { userId });

    return { message: 'Mot de passe modifié avec succès' };
  }

  async toggleActif(id: string, actor: AuthenticatedUser) {
    const user = await this.findFermeUser(id, actor);
    const newActif = !user.actif;
    await user.update({ actif: newActif });
    AppLogger.auth(`Compte ${newActif ? 'activé' : 'désactivé'}`, { userId: id, actif: newActif });
    return this.toPublicUser(user);
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const user = await this.findFermeUser(id, actor);
    await user.destroy();
    AppLogger.auth('Utilisateur supprimé', { userId: id });
    return { message: 'Utilisateur supprimé' };
  }

  /** Ferme obligatoire pour un acteur de ferme (jamais pour un superadmin). */
  private requireFerme(actor: AuthenticatedUser): string {
    if (actor.role === SUPERADMIN_ROLE || !actor.ferme_id) {
      throw new ForbiddenException('Action réservée aux comptes rattachés à une ferme');
    }
    return actor.ferme_id;
  }

  /**
   * Charge un utilisateur en verifiant qu'il appartient a la ferme de l'acteur.
   * Un id d'une autre ferme repond 404 (jamais les donnees de l'autre ferme).
   * Un admin de ferme ne gere que les employes/comptables et son propre compte.
   */
  private async findFermeUser(id: string, actor: AuthenticatedUser): Promise<User> {
    const fermeId = this.requireFerme(actor);
    const user = await this.userModel.findByPk(id, {
      attributes: INTERNAL_USER_ATTRIBUTES,
    });
    if (!user || user.ferme_id !== fermeId) {
      throw new NotFoundException(`Utilisateur #${id} non trouvé`);
    }
    if (user.role === 'admin' && user.id !== actor.id) {
      throw new ForbiddenException(
        'Un admin de ferme ne gère que les comptes employé et comptable',
      );
    }
    return user;
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      nom: user.nom,
      prenom: user.prenom ?? null,
      email: user.email,
      telephone: user.telephone ?? null,
      adresse: user.adresse ?? null,
      role: user.role,
      actif: user.actif,
      ferme_id: user.ferme_id ?? null,
    };
  }

  private signToken(user: User): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      ferme_id: user.ferme_id ?? null,
      pwd: computePasswordVersion(process.env.JWT_SECRET, user.password_hash),
    });
  }
}
