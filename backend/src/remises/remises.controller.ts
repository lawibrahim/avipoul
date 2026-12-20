import { Controller, Get, Put, Post, Body, UseGuards, Inject, Req } from '@nestjs/common';
import { RemisesService } from './remises.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UpdateRemiseTypeClientDto } from './dto/update-remise-type-client.dto.js';
import { UpdateRemiseVolumeDto } from './dto/update-remise-volume.dto.js';
import { SetRemiseModeDto } from './dto/set-remise-mode.dto.js';
import { CalculateRemiseDto } from './dto/calculate-remise.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('remises')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable')
export class RemisesController {
  constructor(@Inject(RemisesService) private readonly remisesService: RemisesService) {}

  @Get('type-client')
  async getRemisesByTypeClient(@Req() req: { user: AuthenticatedUser }) {
    return this.remisesService.getRemisesByTypeClient(requireFermeId(req.user));
  }

  @Get('volume')
  async getRemisesByVolume(@Req() req: { user: AuthenticatedUser }) {
    return this.remisesService.getRemisesByVolume(requireFermeId(req.user));
  }

  @Put('type-client')
  async updateRemiseTypeClient(
    @ValidBody(UpdateRemiseTypeClientDto) body: UpdateRemiseTypeClientDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.remisesService.updateRemiseTypeClient(
      body.type_client,
      body.remise_pct,
      requireFermeId(req.user),
    );
    return { success: true };
  }

  @Put('volume')
  async updateRemiseVolume(
    @ValidBody(UpdateRemiseVolumeDto) body: UpdateRemiseVolumeDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.remisesService.updateRemiseVolume(
      body.seuil_min,
      body.seuil_max,
      body.remise_pct,
      requireFermeId(req.user),
    );
    return { success: true };
  }

  @Get('mode')
  async getRemiseMode(@Req() req: { user: AuthenticatedUser }) {
    return this.remisesService.getRemiseMode(requireFermeId(req.user));
  }

  @Put('mode')
  async setRemiseMode(
    @ValidBody(SetRemiseModeDto) body: SetRemiseModeDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    await this.remisesService.setRemiseMode(body.mode, requireFermeId(req.user));
    return { success: true };
  }

  @Post('calculate')
  async calculateRemise(
    @ValidBody(CalculateRemiseDto) body: CalculateRemiseDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    const remise = await this.remisesService.calculateRemise(
      body.type_client,
      body.quantite,
      requireFermeId(req.user),
    );
    return { remise_pct: remise };
  }
}
