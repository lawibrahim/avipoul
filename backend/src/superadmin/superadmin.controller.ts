import { Body, Controller, Get, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { SuperadminService } from './superadmin.service.js';
import { SupportAccessDto } from './dto/support-access.dto.js';
import { ValidBody } from '../common/valid-body.decorator.js';

/**
 * Panneau plateforme : reserve au role `superadmin` (compte sans ferme).
 * Toute consultation de donnees d'une ferme passe par le support journalise.
 */
@Controller('superadmin')
@UseGuards(JwtAuthGuard, RolesGuard, ThrottlerGuard)
@Roles('superadmin')
export class SuperadminController {
  constructor(@Inject(SuperadminService) private readonly superadminService: SuperadminService) {}

  @Get('overview')
  getOverview() {
    return this.superadminService.getOverview();
  }

  @Get('fermes')
  findFermes() {
    return this.superadminService.findFermes();
  }

  @ApiParam({ name: 'id', description: 'ID de la ferme' })
  @Get('fermes/:id')
  findFerme(@Param('id') id: string) {
    return this.superadminService.findFerme(id);
  }

  @ApiParam({ name: 'id', description: 'ID de la ferme' })
  @Get('fermes/:id/admins')
  findFermeAdmins(@Param('id') id: string) {
    return this.superadminService.findFermeAdmins(id);
  }

  @ApiParam({ name: 'id', description: 'ID de la ferme' })
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('fermes/:id/support-access')
  requestSupportAccess(
    @Param('id') id: string,
    @ValidBody(SupportAccessDto) dto: SupportAccessDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.superadminService.requestSupportAccess(id, dto, req.user);
  }

  @Get('support/audit')
  getSupportAudit(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.superadminService.getSupportAudit(limit, offset);
  }
}
