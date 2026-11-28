import { Logger } from '@nestjs/common';
import { RequestWithId } from '../interface/request-with-id.interface.js';
import { NextFunction, Response } from 'express';

export class RequestLoggerMiddleware {
  private readonly logger = new Logger(RequestLoggerMiddleware.name);

  use(request: RequestWithId, response: Response, next: NextFunction): void {
    const started_At = performance.now();
    response.on('finish', () => {
      const durationMs = Number((performance.now() - started_At).toFixed(2));

      const log = {
        request_id: request.requestId,
        method: request.method,
        paht: request.path,
        status_code: request.statusCode,
        durationMs,
      };
      this.logger.log(JSON.stringify(log));
    });
    next();
  }
}
