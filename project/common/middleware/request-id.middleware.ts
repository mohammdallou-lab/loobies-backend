import { Response, NextFunction } from 'express';
import { RequestWithId } from '../interface/request-with-id.interface.js';
import { randomUUID } from 'crypto';
const Header_request_id = 'X-request-id';

export class RequestIdMiddleware {
  use(request: RequestWithId, response: Response, next: NextFunction): void {
    const incomingRequestId = request.get(Header_request_id);

    const isValidRequestId =
      typeof incomingRequestId === 'string' &&
      /^[a-zA-Z0-9._-]{1,128}$/.test(incomingRequestId);

    const request_id = isValidRequestId ? incomingRequestId : randomUUID();

    request.requestId = request_id;
    response.setHeader(Header_request_id, request_id);

    next();
  }
}
