import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Response } from "express";
import { RequestWithId } from "../interface/request-with-id.interface.js";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();

    const request = context.getRequest<RequestWithId>();
    const response = context.getResponse<Response>();

    const isHttpException = exception instanceof HttpException;
    const isUniqueConflict =
      typeof exception === "object" &&
      exception !== null &&
      "code" in exception &&
      exception.code === "23505";

    const statusCode = isHttpException
      ? exception.getStatus()
      : isUniqueConflict
        ? HttpStatus.CONFLICT
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message = isHttpException
      ? exception.getResponse()
      : isUniqueConflict
        ? "Resource already exists"
        : "Internal server error";

    if (!isHttpException && !isUniqueConflict) {
      this.logger.error(
        `Unhandled exception | requestId=${request.requestId}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      timestamp: new Date().toISOString(),
      path: request.path,
      requestId: request.requestId,
      message,
    });
  }
}
