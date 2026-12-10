import { Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { ConflitsService } from './conflits.service.js';
import { CreateConflitDto } from './dto/create-conflit.dto.js';

@Controller('conflits')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'comptable', 'employe')
export class ConflitsController {
  constructor(
    @Inject(ConflitsService)
    private readonly conflitsService: ConflitsService,
  ) {}

  @Get()
  findAll() {
    return this.conflitsService.findAll();
  }

  @Post()
  create(@Body() items: CreateConflitDto[]) {
    return this.conflitsService.createMany(items);
  }
}
