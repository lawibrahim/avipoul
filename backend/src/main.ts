import 'reflect-metadata';
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { seedSuperAdmin } from './seed/superadmin.seed.js';
import { AppLogger } from './logger/logger.service.js';
import { HttpLoggingInterceptor } from './logger/http.interceptor.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { requireEnv } from './common/env.js';
import { safeMessage } from './common/safe-log.js';
import {
  buildConnectSrc,
  buildCspContent,
  buildSecurityHeaders,
  parseCorsOrigins,
} from './common/http-security.js';

/** Version applicative derivee de backend/package.json (source unique cote backend). */
function readAppVersion(): string {
  const raw = readFileSync(new URL('../package.json', import.meta.url), 'utf8');
  return (JSON.parse(raw) as { version: string }).version;
}

async function bootstrap() {
  // Un secret JWT absent empeche tout demarrage partiel.
  requireEnv('JWT_SECRET');

  AppLogger.init();

  const app = await NestFactory.create(AppModule, {
    logger: false,
  });

  app.useLogger({
    log: (msg) => AppLogger.log(msg),
    error: (msg, trace) => AppLogger.error(msg, trace),
    warn: (msg) => AppLogger.warn(msg),
    debug: (msg) => AppLogger.debug(msg),
    verbose: (msg) => AppLogger.verbose(msg),
  });
  app.useGlobalInterceptors(new HttpLoggingInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  try {
    await seedSuperAdmin();
  } catch {
    AppLogger.error('Superadmin seed failed', undefined, 'Bootstrap');
  }

  const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  // connect-src derive de l'environnement (CORS + service PDF), pas d'adresse codee en dur.
  const connectSrc = buildConnectSrc(
    corsOrigins,
    process.env.PDF_SERVICE_URL,
    process.env.NODE_ENV,
  );
  const securityHeaders = buildSecurityHeaders({
    csp: buildCspContent(connectSrc),
    production: process.env.NODE_ENV === 'production',
  });

  // Security headers
  app.use((req: any, res: any, next: () => void) => {
    res.removeHeader('x-powered-by');
    for (const [name, value] of Object.entries(securityHeaders)) {
      res.setHeader(name, value);
    }
    if (typeof req.path === 'string' && req.path.startsWith('/auth')) {
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  process.on('uncaughtException', () => {
    AppLogger.error('Uncaught exception', undefined, 'Process');
  });
  process.on('unhandledRejection', () => {
    AppLogger.error('Unhandled rejection', undefined, 'Process');
  });

  // Swagger desactive par defaut ; activation explicitement demandee (SWAGGER_ENABLED=true).
  if (process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('AVIPOUL API')
      .setDescription('API de gestion avicole AVIPOUL')
      .setVersion(readAppVersion())
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api-docs', app, document);
    AppLogger.log('Swagger UI available at http://localhost:' + (process.env.PORT || 4000) + '/api-docs', 'Bootstrap');
  }

  const port = process.env.PORT || 4000;
  await app.listen(port);
  AppLogger.log(`Server running on http://localhost:${port}`, 'Bootstrap');
  console.log(`\n  \x1b[32m✔ Backend Avipoul en service sur http://localhost:${port}\x1b[0m\n`);
}
bootstrap().catch((err) => {
  console.error(
    'Erreur au démarrage :',
    safeMessage(err instanceof Error ? err.message : 'erreur inconnue'),
  );
  process.exit(1);
});
