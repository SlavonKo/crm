import { Request, Response, NextFunction } from 'express';

export interface ApiError extends Error {
  statusCode?: number;
  details?: unknown;
}

/**
 * Global error handling middleware
 */
export function errorHandler(err: ApiError, _req: Request, res: Response, _next: NextFunction) {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  console.error(`[Error] Status: ${statusCode}, Message: ${message}`, err.details);

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { details: err.details || err.stack }),
  });
}

/**
 * Validation error response
 */
export function validationError(res: Response, errors: unknown) {
  res.status(400).json({
    error: 'Validation failed',
    details: errors,
  });
}

/**
 * Not found error response
 */
export function notFound(res: Response, resource: string, id: string) {
  res.status(404).json({
    error: `${resource} not found`,
    id,
  });
}

/**
 * Unauthorized error response
 */
export function unauthorized(res: Response, message: string = 'Unauthorized') {
  res.status(401).json({ error: message });
}

/**
 * Forbidden error response
 */
export function forbidden(res: Response, message: string = 'Forbidden') {
  res.status(403).json({ error: message });
}
