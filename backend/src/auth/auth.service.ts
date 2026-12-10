import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import bcrypt from 'bcryptjs';
import { User } from './user.entity.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { AppLogger } from '../logger/logger.service.js';
import { DEFAULT_PUBLIC_ROLE, isUserRole, type UserRole } from '../common/constants.js';
import { computePasswordVersion } from './token-version.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @Inject(JwtService) private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto, requestedRole?: UserRole) {
    if (!dto?.email || !dto?.mot_de_passe || !dto?.nom) {
      throw new BadRequestException('Tous les champs obligatoires doivent être remplis');
    }
    // Le role n'est jamais accepte depuis une inscription publique :
    // seul un appel admin explicite peut le fournir, et il reste contraint.
    const role: UserRole = requestedRole ?? DEFAULT_PUBLIC_ROLE;
    if (!isUserRole(role)) {
      throw new BadRequestException('Rôle invalide');
    }
    const exists = await this.userModel.findOne({
      where: { email: dto.email },
    });
    if (exists) {
      throw new ConflictException('Un compte avec cet email existe déjà');
    }

    const hash = await bcrypt.hash(dto.mot_de_passe, 10);
    const user = await this.userModel.create({
      nom: dto.nom,
      prenom: dto.prenom,
      email: dto.email,
      telephone: dto.telephone,
      adresse: dto.adresse,
      password_hash: hash,
      role,
    });

    AppLogger.auth('Utilisateur créé', { userId: user.id, role: user.role });

    const token = this.signToken(user);
    return {
      token,
      utilisateur: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        telephone: user.telephone,
        adresse: user.adresse,
        role: user.role,
      },
    };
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
        utilisateur: {
          id: user.id,
          nom: user.nom,
          prenom: user.prenom,
          email: user.email,
          telephone: user.telephone,
          adresse: user.adresse,
          role: user.role,
        },
      };
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      AppLogger.error('Erreur inattendue lors de la connexion', undefined, 'AuthService');
      throw err;
    }
  }

  async getProfile(userId: string) {
    const user = await this.userModel.findByPk(userId);
    if (!user) {
      throw new UnauthorizedException('Utilisateur non trouvé');
    }
    return {
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      telephone: user.telephone,
      adresse: user.adresse,
      role: user.role,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
  }

  async findAll() {
    return this.userModel.findAll({
      attributes: ['id', 'nom', 'prenom', 'email', 'telephone', 'adresse', 'role', 'actif', 'created_at', 'updated_at'],
      order: [['nom', 'ASC']],
    });
  }

  async findOne(id: string) {
    const user = await this.userModel.findByPk(id, {
      attributes: ['id', 'nom', 'prenom', 'email', 'telephone', 'adresse', 'role', 'actif', 'created_at', 'updated_at'],
    });
    if (!user) {
      throw new NotFoundException(`Utilisateur #${id} non trouvé`);
    }
    return user;
  }

  async update(id: string, dto: Partial<{ nom: string; prenom?: string; email: string; telephone?: string; adresse?: string; role: string; actif: boolean }>) {
    const user = await this.userModel.findByPk(id);
    if (!user) {
      throw new NotFoundException(`Utilisateur #${id} non trouvé`);
    }
    if (dto.role !== undefined && !isUserRole(dto.role)) {
      throw new BadRequestException('Rôle invalide');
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
    await user.update(updateData);
    return {
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      telephone: user.telephone,
      adresse: user.adresse,
      role: user.role,
      actif: user.actif,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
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

  async toggleActif(id: string) {
    const user = await this.userModel.findByPk(id);
    if (!user) {
      throw new NotFoundException(`Utilisateur #${id} non trouvé`);
    }
    const newActif = !user.actif;
    await user.update({ actif: newActif });
    AppLogger.auth(`Compte ${newActif ? 'activé' : 'désactivé'}`, { userId: id, actif: newActif });
    return {
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      telephone: user.telephone,
      adresse: user.adresse,
      role: user.role,
      actif: user.actif,
    };
  }

  async remove(id: string) {
    const user = await this.userModel.findByPk(id);
    if (!user) {
      throw new NotFoundException(`Utilisateur #${id} non trouvé`);
    }
    await user.destroy();
    AppLogger.auth('Utilisateur supprimé', { userId: id });
    return { message: 'Utilisateur supprimé' };
  }

  private signToken(user: User): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      pwd: computePasswordVersion(process.env.JWT_SECRET, user.password_hash),
    });
  }
}
