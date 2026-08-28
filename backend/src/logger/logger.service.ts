import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGS_DIR = path.resolve(__dirname, '../../logs');

class AppLoggerImpl {
  private winston!: winston.Logger;

  init() {
    const errorTransport = new DailyRotateFile({
      filename: path.join(LOGS_DIR, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d',
      maxSize: '20m',
      zippedArchive: true,
      level: 'error',
    });

    const combinedTransport = new DailyRotateFile({
      filename: path.join(LOGS_DIR, 'combined-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d',
      maxSize: '20m',
      zippedArchive: true,
      level: 'info',
    });

    this.winston = winston.createLogger({
      level: 'info',
      defaultMeta: { service: 'avipoul' },
      transports: [errorTransport, combinedTransport],
    });
  }

  log(message: string, context?: string) {
    this.winston.info(message, { context });
  }

  error(message: string, trace?: string, context?: string) {
    this.winston.error(message, { trace, context });
  }

  warn(message: string, context?: string) {
    this.winston.warn(message, { context });
  }

  debug(message: string, context?: string) {
    this.winston.debug(message, { context });
  }

  verbose(message: string, context?: string) {
    this.winston.verbose(message, { context });
  }

  auth(message: string, meta?: Record<string, unknown>) {
    this.winston.info(message, { context: 'Auth', ...meta });
  }

  http(message: string, meta?: Record<string, unknown>) {
    this.winston.info(message, { context: 'HTTP', ...meta });
  }
}

export const AppLogger = new AppLoggerImpl();
