import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorResponseDto } from './api-response.dto';

const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
  500: 'INTERNAL_ERROR',
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';
    let details: any = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const msg = (body as any).message;
        if (Array.isArray(msg)) {
          // class-validator errors
          message = 'Validation failed';
          details = msg;
        } else if (msg) {
          message = String(msg);
        }
        if ((body as any).details !== undefined) details = (body as any).details;
      }
    } else {
      // Unknown error: log it, but never leak internals to the client
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    const payload: ErrorResponseDto = {
      error: message,
      code: CODE_BY_STATUS[status] ?? 'ERROR',
    };
    if (details !== undefined) payload.details = details;

    response.status(status).json(payload);
  }
}
