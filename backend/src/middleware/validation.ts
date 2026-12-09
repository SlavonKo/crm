import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { validationError } from './error-handler.js';

/**
 * Middleware factory for Zod validation
 * Usage: app.post('/route', validate(MySchema), handler)
 */
export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.body);

      if (!result.success) {
        return validationError(res, result.error.flatten());
      }

      // Replace body with validated data
      req.body = result.data;
      next();
    } catch (error) {
      validationError(res, { message: 'Validation error' });
    }
  };
}

/**
 * Middleware factory for query parameter validation
 */
export function validateQuery(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.query);

      if (!result.success) {
        return validationError(res, result.error.flatten());
      }

      req.query = result.data as any;
      next();
    } catch (error) {
      validationError(res, { message: 'Query validation error' });
    }
  };
}
