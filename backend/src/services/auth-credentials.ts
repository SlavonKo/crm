/**
 * Authentication credentials - Database backed
 * 
 * Validates email and password against database users instead of hardcoded whitelist.
 */

import CryptoJS from 'crypto-js';
import { db } from '../db.js';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  role: string;
  totpConfigured: boolean;
}

/**
 * Validate email and password against database.
 * Returns user record if credentials are valid, null otherwise.
 */
export async function validateCredentials(
  email: string,
  password: string
): Promise<UserRecord | null> {
  const normalised = email.trim().toLowerCase();

  try {
    // Find user in database by email
    const user = await db.crmUser.findUnique({
      where: { email: normalised },
      select: {
        id: true,
        email: true,
        displayName: true,
        passwordHash: true,
        role: true,
        totpConfigured: true,
        isActive: true,
      },
    });

    if (!user) {
      console.log(`[Auth] User not found: ${normalised}`);
      return null;
    }

    if (!user.isActive) {
      console.log(`[Auth] User is inactive: ${normalised}`);
      return null;
    }

    // Validate password
    const inputHash = CryptoJS.SHA256(password).toString();
    if (inputHash !== user.passwordHash) {
      console.log(`[Auth] Invalid password for ${normalised}`);
      return null;
    }

    console.log(`[Auth] Credentials valid for ${normalised}`);

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      totpConfigured: user.totpConfigured,
    };
  } catch (error) {
    console.error('[Auth] Database error during validation:', error);
    throw error;
  }
}

/**
 * Check if email is registered in database
 */
export async function isEmailRegistered(email: string): Promise<boolean> {
  const normalised = email.trim().toLowerCase();

  try {
    const user = await db.crmUser.findUnique({
      where: { email: normalised },
      select: { id: true },
    });

    return !!user;
  } catch (error) {
    console.error('[Auth] Database error checking email:', error);
    return false;
  }
}

/**
 * Get user by email (for auth flow)
 */
export async function getUserByEmail(email: string): Promise<UserRecord | null> {
  const normalised = email.trim().toLowerCase();

  try {
    const user = await db.crmUser.findUnique({
      where: { email: normalised },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        totpConfigured: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      totpConfigured: user.totpConfigured,
    };
  } catch (error) {
    console.error('[Auth] Database error getting user:', error);
    return null;
  }
}
