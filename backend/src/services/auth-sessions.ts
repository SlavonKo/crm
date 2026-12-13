/**
 * In-memory session storage for authentication flow
 * 
 * This stores pending TOTP setups and verification states temporarily.
 * In production, this should be moved to Redis or database.
 */

export interface PendingSession {
  email: string;
  totpSecret: string;
  displayName: string;
  uid: string;
  createdAt: Date;
}

// In-memory store with auto-expiration
const pendingSessions = new Map<string, PendingSession>();

// Auto-cleanup expired sessions every 5 minutes
setInterval(() => {
  const now = Date.now();
  const expiryTime = 15 * 60 * 1000; // 15 minutes

  for (const [key, session] of pendingSessions.entries()) {
    if (now - session.createdAt.getTime() > expiryTime) {
      pendingSessions.delete(key);
      console.log(`[Auth] Cleaned up expired session for ${session.email}`);
    }
  }
}, 5 * 60 * 1000);

/**
 * Create a pending session for TOTP setup
 */
export function createPendingSession(session: PendingSession): string {
  const sessionId = generateSessionId();
  pendingSessions.set(sessionId, { ...session, createdAt: new Date() });
  console.log(`[Auth] Created pending session ${sessionId} for ${session.email}`);
  return sessionId;
}

/**
 * Get pending session by ID
 */
export function getPendingSession(sessionId: string): PendingSession | null {
  const session = pendingSessions.get(sessionId);
  
  if (!session) {
    return null;
  }

  // Check if expired (15 minutes)
  const now = Date.now();
  const expiryTime = 15 * 60 * 1000;
  
  if (now - session.createdAt.getTime() > expiryTime) {
    pendingSessions.delete(sessionId);
    console.log(`[Auth] Session ${sessionId} expired`);
    return null;
  }

  return session;
}

/**
 * Delete pending session
 */
export function deletePendingSession(sessionId: string): void {
  pendingSessions.delete(sessionId);
  console.log(`[Auth] Deleted pending session ${sessionId}`);
}

/**
 * Generate a random session ID
 */
function generateSessionId(): string {
  return 'sess_' + Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15);
}
