import { Controller, Inject, Post, Req, UseGuards, Logger } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';
import { VerificationsJob } from './verifications.job.js';
import type { AuthenticatedUser } from '../../auth/authenticated-user.js';
import { requireFermeId } from '../../common/ferme-scope.js';

@Controller('jobs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class JobsController {
  private readonly logger = new Logger(JobsController.name);

  constructor(@Inject(VerificationsJob) private readonly verificationsJob: VerificationsJob) {}

  @Post('verifications/run')
  async runVerifications(@Req() req: { user: AuthenticatedUser }) {
    this.logger.log('Déclenchement manuel des vérifications');
    const result = await this.verificationsJob.runAllChecks(requireFermeId(req.user));
    return {
      message: 'Vérifications exécutées avec succès',
      result,
    };
  }
}
