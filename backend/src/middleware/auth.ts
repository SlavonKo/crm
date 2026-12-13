import { Request, Response, NextFunction } from 'express';
import { unauthorized } from './error-handler.js';

/**
 * Extend Express Request to include user info
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        displayName: string;
        phoneNumber: string;
        role: string;
        email?: string;
      };
    }
  }
}

/**
 * Authentication middleware.
 * Verifies and decodes JWT token from Authorization header.
 * Token format: Bearer <JWT>
 * 
 * JWT contains: { uid, email, displayName, role, iat, exp }
 */

import { jwtService } from '../services/jwt.service.js';

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split('Bearer ')[1];

    if (!token) {
      return unauthorized(res, 'No token provided');
    }

    // Verify JWT token
    const decoded = jwtService.verifyToken(token);
    
    if (!decoded) {
      return unauthorized(res, 'Invalid or expired token');
    }

    // Attach user to request
    req.user = {
      uid: decoded.uid,
      displayName: decoded.displayName,
      phoneNumber: decoded.phoneNumber || '',
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (error) {
    console.error('[Auth] Middleware error:', error);
    return unauthorized(res, 'Authentication failed');
  }
}

/**
 * Optional auth middleware - doesn't fail if no token
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split('Bearer ')[1];

    if (token) {
      const decoded = jwtService.verifyToken(token);
      
      if (decoded && decoded.uid && decoded.email && decoded.role) {
        req.user = {
          uid: decoded.uid,
          displayName: decoded.displayName || 'User',
          phoneNumber: decoded.phoneNumber || '',
          email: decoded.email,
          role: decoded.role,
        };
      }
    }

    next();
  } catch (error) {
    // Silently continue on error for optional auth
    next();
  }
}

/**
 * Admin-only middleware
 */
export function adminOnly(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return unauthorized(res, 'Admin access required');
  }
  next();
}
