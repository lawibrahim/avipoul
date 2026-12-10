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
  heartbeat(@Body() dto: HeartbeatDto, @Req() req: { user: { id: string } }) {
    return this.syncService.heartbeat(dto.deviceId, req.user.id, dto.pending);
  }
}
