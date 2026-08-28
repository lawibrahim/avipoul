import { Module } from '@nestjs/common';
import { HttpLoggingInterceptor } from './http.interceptor.js';

@Module({
  providers: [HttpLoggingInterceptor],
  exports: [HttpLoggingInterceptor],
})
export class LoggerModule {}
