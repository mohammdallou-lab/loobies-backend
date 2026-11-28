import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { finalize, Observable } from 'rxjs';
import { performance } from 'node:perf_hooks';
import { RequestWithId } from '../interface/request-with-id.interface.js';
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TimingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const request = context.switchToHttp().getRequest<RequestWithId>();

    const method = request.method;
    const route = request.route?.path ?? request.path ?? 'Unknown';
    const Request_id = request.requestId;
    const startTime = performance.now();

    return next.handle().pipe(
      finalize(() => {
        const duration = performance.now() - startTime;
        this.logger.log(
          `${method} ${route} - ${duration.toFixed(2)}ms ..............Id: ${Request_id}`,
        );
      }),
    );
  }
}
