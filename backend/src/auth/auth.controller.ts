import { Body, Controller, Get, Inject, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { RegisterFermeAdminDto } from './dto/register-ferme-admin.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthenticatedUser } from './authenticated-user.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  // Inscription publique : cree une ferme et son premier admin.
  // Limite stricte anti-abus (5 requetes / minute / IP).
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('inscription')
  register(@ValidBody(RegisterFermeAdminDto) dto: RegisterFermeAdminDto) {
    return this.authService.registerFermeAdmin(dto);
  }

  // Connexion : limite stricte anti force brute (10 requetes / minute / IP).
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('connexion')
  login(@ValidBody(LoginDto) dto: LoginDto) {
    return this.authService.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profil')
  getProfile(@Req() req: { user: AuthenticatedUser }) {
    return this.authService.getProfile(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profil/mot-de-passe')
  changePassword(
    @Req() req: { user: AuthenticatedUser },
    @ValidBody(ChangePasswordDto) dto: ChangePasswordDto
  ) {
    return this.authService.changePassword(req.user.id, dto.mot_de_passe_actuel, dto.nouveau_mot_de_passe);
  }
}
