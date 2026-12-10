import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectModel } from '@nestjs/sequelize';
import { User } from './user.entity.js';
import { AppLogger } from '../logger/logger.service.js';
import { requireEnv } from '../common/env.js';
import { computePasswordVersion, passwordVersionMatches } from './token-version.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireEnv('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string; email: string; pwd?: string }) {
    const user = await this.userModel.findByPk(payload.sub);
    if (!user) {
      AppLogger.auth('JWT — utilisateur introuvable', { userId: payload.sub });
      throw new UnauthorizedException('Utilisateur non trouvé ou inactif');
    }
    if (!user.actif) {
      AppLogger.auth('JWT — compte inactif', { userId: payload.sub });
      throw new UnauthorizedException('Utilisateur non trouvé ou inactif');
    }
    // Revocation : un token emis avant un changement de mot de passe
    // porte une ancienne empreinte et est rejete.
    const currentVersion = computePasswordVersion(process.env.JWT_SECRET, user.password_hash);
    if (!passwordVersionMatches(payload.pwd, currentVersion)) {
      AppLogger.auth('JWT — token revoque (mot de passe change)', { userId: payload.sub });
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter');
    }
    return { id: user.id, nom: user.nom, email: user.email, role: user.role };
  }
}
