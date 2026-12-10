import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppLogger } from '../logger/logger.service.js';
import { safeUrl } from './safe-log.js';
import { safeHttpError } from './http-safe-messages.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Erreur interne du serveur';
    let errorCode = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const safe = safeHttpError(status, exception.getResponse());
      message = safe.message;
      errorCode = safe.errorCode;
    }

    // Identifiant imprevisible, correle aux logs serveur uniquement.
    // Aucun message, stack, URL query ni corps d'erreur n'est journalise brut :
    // un secret arbitraire ne peut pas etre reconnu par les patterns.
    const errorId = randomUUID();
    AppLogger.error(
      `[${errorId}] ${request.method} ${safeUrl(request.url)} → ${status}`,
      undefined,
      'ExceptionFilter',
    );

    response.status(status).json({
      statusCode: status,
      message,
      errorCode,
      timestamp: new Date().toISOString(),
      errorId,
    });
  }
}
