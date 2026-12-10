import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import { fileURLToPath } from 'url';
import { safeMessage, safeTrace, scrubRecord } from '../common/safe-log.js';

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
    this.winston.info(safeMessage(message, 1000), { context });
  }

  error(message: string, trace?: string, context?: string) {
    this.winston.error(safeMessage(message, 1000), {
      trace: safeTrace(trace),
      context,
    });
  }

  warn(message: string, context?: string) {
    this.winston.warn(safeMessage(message, 1000), { context });
  }

  debug(message: string, context?: string) {
    this.winston.debug(safeMessage(message, 1000), { context });
  }

  verbose(message: string, context?: string) {
    this.winston.verbose(safeMessage(message, 1000), { context });
  }

  auth(message: string, meta?: Record<string, unknown>) {
    this.winston.info(safeMessage(message, 500), {
      context: 'Auth',
      ...scrubRecord(meta),
    });
  }

  http(message: string, meta?: Record<string, unknown>) {
    this.winston.info(safeMessage(message, 500), {
      context: 'HTTP',
      ...scrubRecord(meta),
    });
  }
}

export const AppLogger = new AppLoggerImpl();
