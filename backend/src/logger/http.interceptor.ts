import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AppLogger } from './logger.service.js';
import { maskIp, safeUrl } from '../common/safe-log.js';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const { method } = req;
    const url = safeUrl(req.url);
    const ip = maskIp(req.ip);
    const userId = req.user?.id || 'anonymous';
    const now = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse();
          const duration = Date.now() - now;
          const status = res.statusCode;

          AppLogger.http(`${method} ${url} ${status} ${duration}ms`, {
            method,
            url,
            status,
            duration,
            ip,
            userId,
          });
        },
        error: (err: { status?: number }) => {
          const duration = Date.now() - now;
          const status = err.status || 500;

          // Aucun message d'erreur brut : il peut contenir un secret arbitraire.
          AppLogger.http(`${method} ${url} ${status} ${duration}ms`, {
            method,
            url,
            status,
            duration,
            ip,
            userId,
          });
        },
      }),
    );
  }
}
