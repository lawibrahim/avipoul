import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { seedAdmin } from './seed/admin.seed.js';
import { AppLogger } from './logger/logger.service.js';
import { HttpLoggingInterceptor } from './logger/http.interceptor.js';

async function bootstrap() {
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

  try {
    await seedAdmin();
  } catch (err) {
    AppLogger.error('Admin seed failed', (err as Error).stack, 'Bootstrap');
  }

  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  process.on('uncaughtException', (err) => {
    AppLogger.error('Uncaught exception', err.stack, 'Process');
  });
  process.on('unhandledRejection', (reason) => {
    AppLogger.error('Unhandled rejection', String(reason), 'Process');
  });

  const port = process.env.PORT || 4000;
  await app.listen(port);
  AppLogger.log(`Server running on http://localhost:${port}`, 'Bootstrap');
  console.log(`\n  \x1b[32m✔ Backend Avipoul en service sur http://localhost:${port}\x1b[0m\n`);
}
bootstrap().catch((err) => {
  console.error('Erreur au démarrage:', err);
  process.exit(1);
});
