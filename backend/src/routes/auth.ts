/**
 * Authentication Routes
 * 
 * Flow:
 * 1. POST /login -> validate email+password -> return QR code or ask for TOTP
 * 2. POST /confirm-totp-setup -> verify first code -> return JWT token
 * 3. POST /verify-totp -> verify regular TOTP -> return JWT token
 */

import { Router, Request, Response } from 'express';
import { validate } from '../middleware/validation.js';
import {
  LoginRequestSchema,
  LoginResponseSchema,
  ConfirmTotpSetupSchema,
  VerifyTotpSchema,
  TotpVerificationResponseSchema,
} from '../schemas/zod-schemas.js';
import { validateCredentials, isEmailWhitelisted } from '../services/auth-credentials.js';
import { totpService } from '../services/totp.service.js';
import { jwtService } from '../services/jwt.service.js';
import {
  createPendingSession,
  getPendingSession,
  deletePendingSession,
} from '../services/auth-sessions.js';
import { db } from '../db.js';

const router = Router();

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 1: Validate email + password
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/v1/auth/login
 * 
 * Request: { email, password }
 * Response: 
 *   - If TOTP already setup: { step: 'totp', email, totpConfigured: true }
 *   - If first login: { step: 'setup-totp', email, totpConfigured: false, qrCode: 'data:image/png...' }
 */
router.post('/login', validate(LoginRequestSchema), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    console.log(`[Auth] Login attempt for ${email}`);

    // Step 1: Validate credentials against database
    const userRecord = await validateCredentials(email, password);
    if (!userRecord) {
      console.log(`[Auth] Invalid credentials for ${email}`);
      return res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    console.log(`[Auth] Credentials valid for ${email}`);

    // Step 2: Generate TOTP secret and create pending session
    const totpSecret = totpService.generateSecret();
    
    const sessionId = createPendingSession({
      email,
      totpSecret,
      displayName: userRecord.displayName,
      uid: userRecord.id, // Use DB id instead of hardcoded uid
      createdAt: new Date(),
    });

    // Check if TOTP is already configured from database
    const totpConfigured = userRecord.totpConfigured;

    if (!totpConfigured) {
      // First login - generate QR code
      console.log(`[Auth] First login for ${email}, generating QR code`);
      const qrCode = await totpService.getQrCodeDataUrl(totpSecret, email);

      return res.json({
        step: 'setup-totp',
        email,
        totpConfigured: false,
        sessionId,
        qrCode,
      });
    } else {
      // Returning user - ask for TOTP code
      console.log(`[Auth] TOTP configured for ${email}, asking for code`);
      return res.json({
        step: 'totp',
        email,
        totpConfigured: true,
        sessionId,
      });
    }
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({
      error: 'LOGIN_ERROR',
      message: 'Failed to process login',
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 2a: Confirm first-time TOTP setup
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/v1/auth/confirm-totp-setup
 * 
 * Request: { email, code, sessionId }
 * Response: { success: true, token: '...', user: {...} }
 */
router.post('/confirm-totp-setup', validate(ConfirmTotpSetupSchema), async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;
    const sessionId = req.headers['x-session-id'] as string;

    console.log(`[Auth] Confirming TOTP setup for ${email}`);

    if (!sessionId) {
      return res.status(400).json({
        error: 'MISSING_SESSION',
        message: 'Session ID required',
      });
    }

    // Get pending session
    const session = getPendingSession(sessionId);
    if (!session) {
      console.log(`[Auth] Session ${sessionId} not found or expired`);
      return res.status(401).json({
        error: 'SESSION_EXPIRED',
        message: 'Session expired, please login again',
      });
    }

    if (session.email !== email) {
      console.log(`[Auth] Email mismatch for session ${sessionId}`);
      return res.status(400).json({
        error: 'EMAIL_MISMATCH',
        message: 'Email does not match session',
      });
    }

    // Verify TOTP code
    const isValid = await totpService.verify(code, session.totpSecret);
    if (!isValid) {
      console.log(`[Auth] Invalid TOTP code for ${email}`);
      return res.status(401).json({
        error: 'INVALID_CODE',
        message: 'Invalid verification code',
      });
    }

    console.log(`[Auth] TOTP code verified for ${email}, saving to database`);

    // Save TOTP secret to database
    await db.crmUser.update({
      where: { email },
      data: {
        totpSecret: session.totpSecret,
        totpConfigured: true,
        totpVerifiedAt: new Date(),
        lastLoginAt: new Date(),
      },
    });

    // Clean up pending session
    deletePendingSession(sessionId);

    // Create JWT token
    const token = jwtService.generateToken({
      uid: session.uid,
      email: session.email,
      displayName: session.displayName,
      role: 'admin',
    });

    res.json({
      success: true,
      token,
      user: {
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
        role: 'admin',
      },
    });
  } catch (err) {
    console.error('[Auth] Confirm TOTP setup error:', err);
    res.status(500).json({
      error: 'CONFIRMATION_ERROR',
      message: 'Failed to confirm TOTP setup',
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 2b: Verify regular TOTP code
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/v1/auth/verify-totp
 * 
 * Request: { email, code }
 * Response: { success: true, token: '...', user: {...} }
 */
router.post('/verify-totp', validate(VerifyTotpSchema), async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;
    const sessionId = req.headers['x-session-id'] as string;

    console.log(`[Auth] Verifying TOTP for ${email}`);

    if (!sessionId) {
      return res.status(400).json({
        error: 'MISSING_SESSION',
        message: 'Session ID required',
      });
    }

    // Get pending session
    const session = getPendingSession(sessionId);
    if (!session) {
      console.log(`[Auth] Session ${sessionId} not found or expired`);
      return res.status(401).json({
        error: 'SESSION_EXPIRED',
        message: 'Session expired, please login again',
      });
    }

    if (session.email !== email) {
      console.log(`[Auth] Email mismatch for session ${sessionId}`);
      return res.status(400).json({
        error: 'EMAIL_MISMATCH',
        message: 'Email does not match session',
      });
    }

    // Verify TOTP code
    const isValid = await totpService.verify(code, session.totpSecret);
    if (!isValid) {
      console.log(`[Auth] Invalid TOTP code for ${email}`);
      return res.status(401).json({
        error: 'INVALID_CODE',
        message: 'Invalid verification code',
      });
    }

    console.log(`[Auth] TOTP verified for ${email}`);
    
    // Update last login time in database
    await db.crmUser.update({
      where: { email },
      data: {
        lastLoginAt: new Date(),
      },
    });
    
    deletePendingSession(sessionId);

    // Create JWT token
    const token = jwtService.generateToken({
      uid: session.uid,
      email: session.email,
      displayName: session.displayName,
      role: 'admin',
    });

    res.json({
      success: true,
      token,
      user: {
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
        role: 'admin',
      },
    });
  } catch (err) {
    console.error('[Auth] Verify TOTP error:', err);
    res.status(500).json({
      error: 'VERIFICATION_ERROR',
      message: 'Failed to verify TOTP code',
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// Logout
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/v1/auth/logout
 */
router.post('/logout', (req: Request, res: Response) => {
  // In production, revoke refresh tokens here
  res.json({ message: 'Logged out successfully' });
});

export default router;
