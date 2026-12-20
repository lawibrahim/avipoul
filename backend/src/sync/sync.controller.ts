import {
  Body,
  Controller,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { SyncService } from './sync.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

class HeartbeatDto {
  @IsString()
  @IsNotEmpty()
  deviceId!: string;

  @IsInt()
  @Min(0)
  @Max(100000)
  pending!: number;
}

@Controller('sync')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class SyncController {
  constructor(@Inject(SyncService) private readonly syncService: SyncService) {}

  @Post('heartbeat')
  heartbeat(@ValidBody(HeartbeatDto) dto: HeartbeatDto, @Req() req: { user: AuthenticatedUser }) {
    return this.syncService.heartbeat(
      dto.deviceId,
      req.user.id,
      dto.pending,
      requireFermeId(req.user),
    );
  }
}
