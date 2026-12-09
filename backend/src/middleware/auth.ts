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
 * Mock authentication middleware.
 * In production, this would verify Firebase ID token.
 *
 * For development, we accept:
 * 1. Authorization header with any token format
 * 2. Known test UIDs: 'admin-001', 'tech-001'
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split('Bearer ')[1];

  if (!token) {
    return unauthorized(res, 'No token provided');
  }

  // Mock: Check if token is valid (in production, verify with Firebase)
  // For development, any Bearer token is accepted
  // The actual user data would come from Firebase Admin SDK

  // For now, we'll extract user info from a mock user store
  // In production: const decoded = await admin.auth().verifyIdToken(token);
  const mockUsers: Record<string, any> = {
    'admin-token': {
      uid: 'admin-001',
      displayName: 'Іван Адмін',
      phoneNumber: '+380671234567',
      role: 'admin',
      email: 'admin@motoworkshop.ua',
    },
    'tech-token': {
      uid: 'tech-001',
      displayName: 'Петро Технік',
      phoneNumber: '+380672345678',
      role: 'technician',
      email: 'tech@motoworkshop.ua',
    },
  };

  // Allow any token for development (you can add specific logic if needed)
  // For production, verify with Firebase Admin SDK
  req.user = mockUsers[token] || {
    uid: 'dev-user-' + Date.now(),
    displayName: 'Dev User',
    phoneNumber: '+380670000000',
    role: 'admin',
  };

  next();
}

/**
 * Optional auth middleware - doesn't fail if no token
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split('Bearer ')[1];

  if (token) {
    const mockUsers: Record<string, any> = {
      'admin-token': {
        uid: 'admin-001',
        displayName: 'Іван Адмін',
        phoneNumber: '+380671234567',
        role: 'admin',
      },
      'tech-token': {
        uid: 'tech-001',
        displayName: 'Петро Технік',
        phoneNumber: '+380672345678',
        role: 'technician',
      },
    };

    req.user = mockUsers[token];
  }

  next();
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
