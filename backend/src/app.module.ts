import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { StoreService } from './data/store.service';
import { SafirController } from './modules/safir.controller';
import { AuthController } from './security/auth.controller';
import { IdempotencyInterceptor } from './security/idempotency.interceptor';
import { SapAdapterService } from './sap/sap-adapter.service';

@Module({
  controllers: [AuthController, SafirController],
  providers: [
    StoreService,
    SapAdapterService,
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotencyInterceptor,
    },
  ],
})
export class AppModule {}
