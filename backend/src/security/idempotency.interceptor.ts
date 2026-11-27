import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';

interface CachedResponse {
  timestamp: number;
  payload: any;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly cache = new Map<string, CachedResponse>();
  private readonly ttlMs = 1000 * 60 * 30; // 30 minutes

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    if (!req || !['POST', 'PATCH', 'PUT'].includes(req.method)) {
      return next.handle();
    }

    const rawKey =
      req.headers?.['x-idempotency-key'] || req.headers?.['X-Idempotency-Key'];
    if (!rawKey || typeof rawKey !== 'string') {
      return next.handle();
    }

    const compositeKey = `${req.method}:${req.url}:${rawKey.trim()}`;
    const existing = this.cache.get(compositeKey);
    if (existing && Date.now() - existing.timestamp < this.ttlMs) {
      res?.setHeader?.('X-Idempotency-Replayed', 'true');
      return of(existing.payload);
    }

    return next.handle().pipe(
      tap((data) => {
        if (this.cache.size > 500) {
          const oldestKey = this.cache.keys().next().value;
          if (oldestKey) this.cache.delete(oldestKey);
        }
        this.cache.set(compositeKey, {
          timestamp: Date.now(),
          payload: data,
        });
        res?.setHeader?.('X-Idempotency-Replayed', 'false');
      }),
    );
  }
}
