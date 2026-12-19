import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Xác định HTTP Status Code
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // Trích xuất thông điệp chi tiết từ exception
    let message: any = 'Lỗi máy chủ nội bộ (Internal Server Error)';
    let errorName = 'InternalServerError';
    let errorCode: string | undefined;

    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, any>;
        message = resObj.message || exception.message;
        errorName = resObj.error || exception.name;
        errorCode =
          typeof resObj.errorCode === 'string' ? resObj.errorCode : undefined;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      this.logger.error(
        `Unhandled Exception: ${exception.message}`,
        exception.stack,
      );
    }
    // Đóng gói cấu trúc JSON Envelope chuẩn hóa theo tiêu chí nghiệm thu TASK-S1-08
    const errorResponse = {
      statusCode: status,
      message: message,
      error: errorName,
      ...(errorCode ? { errorCode } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    if (
      status === HttpStatus.UNAUTHORIZED &&
      errorCode === 'SSO_DOMAIN_FORBIDDEN' &&
      request.path.endsWith('/auth/google/callback')
    ) {
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      return response.redirect(
        303,
        `${clientUrl}/unauthorized?reason=student-account-required`,
      );
    }

    response.status(status).json(errorResponse);
  }
}
