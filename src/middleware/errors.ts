import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.path}`));
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const apiErr =
    err instanceof ApiError
      ? err
      : err instanceof ZodError
        ? new ApiError(400, 'VALIDATION_ERROR', err.issues.map((i) => i.message).join('; '))
        : new ApiError(500, 'INTERNAL_ERROR', 'Unexpected error');

  // Avoid leaking stack traces by default
  res.status(apiErr.status).json({
    error: {
      code: apiErr.code,
      message: apiErr.message,
    },
  });
}
