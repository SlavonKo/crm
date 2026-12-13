/**
 * JWT Service - Token Generation and Verification
 * 
 * Uses jsonwebtoken (JWT) for secure token signing and verification.
 * Tokens are signed with a secret and include expiration.
 */

import jwt from 'jsonwebtoken';

export interface JwtPayload {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  iat?: number;
  exp?: number;
}

// Get JWT secret from environment or use default for development
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';

// Token expiration time
const TOKEN_EXPIRY = '7d'; // 7 days

export class JwtService {
  /**
   * Generate a new JWT token
   */
  generateToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    console.log(`[JWT] Generating token for ${payload.email}`);
    
    try {
      const token = jwt.sign(payload, JWT_SECRET, {
        expiresIn: TOKEN_EXPIRY,
        algorithm: 'HS256',
      });
      
      console.log(`[JWT] Token generated successfully`);
      return token;
    } catch (error) {
      console.error('[JWT] Failed to generate token:', error);
      throw new Error('Failed to generate token');
    }
  }

  /**
   * Verify and decode a JWT token
   */
  verifyToken(token: string): JwtPayload | null {
    try {
      console.log('[JWT] Verifying token...');
      const decoded = jwt.verify(token, JWT_SECRET, {
        algorithms: ['HS256'],
      }) as JwtPayload;
      
      console.log(`[JWT] Token verified for ${decoded.email}`);
      return decoded;
    } catch (error: any) {
      console.error('[JWT] Token verification failed:', error.message);
      return null;
    }
  }

  /**
   * Extract user information from a valid token
   */
  extractUserFromToken(token: string): JwtPayload | null {
    return this.verifyToken(token);
  }

  /**
   * Check if token is expired (without throwing error)
   */
  isTokenExpired(token: string): boolean {
    try {
      const decoded = jwt.decode(token) as JwtPayload | null;
      if (!decoded || !decoded.exp) {
        return true;
      }
      return decoded.exp * 1000 < Date.now();
    } catch {
      return true;
    }
  }

  /**
   * Get time until token expiry in milliseconds
   */
  getTimeUntilExpiry(token: string): number | null {
    try {
      const decoded = jwt.decode(token) as JwtPayload | null;
      if (!decoded || !decoded.exp) {
        return null;
      }
      const expiryTime = decoded.exp * 1000;
      const timeLeft = expiryTime - Date.now();
      return timeLeft > 0 ? timeLeft : null;
    } catch {
      return null;
    }
  }
}

// Export singleton instance
export const jwtService = new JwtService();
