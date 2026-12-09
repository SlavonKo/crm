import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { unauthorized } from '../middleware/error-handler.js';

const router = Router();

/**
 * POST /api/v1/auth/verify
 * Verify Firebase ID token and return user data
 */
router.post('/verify', async (req: Request, res: Response) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return unauthorized(res, 'idToken is required');
    }

    // Mock verification - in production, use Firebase Admin SDK
    // const decoded = await admin.auth().verifyIdToken(idToken);
    // For now, we'll accept any token and use mock user data

    // Try to find user in database (mock for now)
    const mockUser = {
      uid: 'admin-001',
      displayName: 'Іван Адмін',
      phoneNumber: '+380671234567',
      email: 'admin@motoworkshop.ua',
      role: 'admin',
    };

    res.json({
      uid: mockUser.uid,
      phoneNumber: mockUser.phoneNumber,
      displayName: mockUser.displayName,
      role: mockUser.role,
      email: mockUser.email,
    });
  } catch (err) {
    console.error('Auth verification error:', err);
    unauthorized(res, 'Invalid token');
  }
});

/**
 * POST /api/v1/auth/logout
 * Invalidate user session (optional)
 */
router.post('/logout', (req: Request, res: Response) => {
  // In production, revoke refresh tokens here
  res.json({ message: 'Logged out successfully' });
});

export default router;
