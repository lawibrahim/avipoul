import { Body, Controller, Get, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { ConflitsService } from './conflits.service.js';
import { CreateConflitDto } from './dto/create-conflit.dto.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import { ValidBody } from '../common/valid-body.decorator.js';

@Controller('conflits')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class ConflitsController {
  constructor(
    @Inject(ConflitsService)
    private readonly conflitsService: ConflitsService,
  ) {}

  @Get()
  findAll(@Req() req: { user: AuthenticatedUser }) {
    return this.conflitsService.findAll(requireFermeId(req.user));
  }

  @Post()
  create(@ValidBody(CreateConflitDto, { each: true }) items: CreateConflitDto[], @Req() req: { user: AuthenticatedUser }) {
    return this.conflitsService.createMany(items, requireFermeId(req.user));
  }
}
