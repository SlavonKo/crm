/**
 * TOTP Service - Two-Factor Authentication
 * 
 * Uses otplib for generating and verifying Time-based One-Time Passwords.
 * This is a port of the frontend TotpService to the backend.
 */

import { generateSecret, generateURI, verify } from 'otplib';
import QRCode from 'qrcode';

/** Application name shown in Google Authenticator */
const ISSUER = 'MotoWorkshop CRM';

export class TotpService {
  /**
   * Generate a new random Base32 TOTP secret (20 bytes = 160-bit).
   */
  generateSecret(): string {
    console.log('[TOTP] Generating new secret...');
    const secret = generateSecret();
    console.log('[TOTP] Secret generated:', secret ? `OK (length: ${secret.length})` : 'FAILED');
    return secret;
  }

  /**
   * Build an `otpauth://` URI and render it as a base64 PNG data URL.
   * The QR-code is scanned by Google Authenticator during first-time setup.
   */
  async getQrCodeDataUrl(secret: string, accountEmail: string): Promise<string> {
    console.log('[TOTP] Generating QR code for', accountEmail);
    try {
      const uri = generateURI({
        secret,
        label: accountEmail,
        issuer: ISSUER,
      });
      console.log('[TOTP] URI generated, rendering QR code...');
      return await QRCode.toDataURL(uri, { width: 256, margin: 2 });
    } catch (err) {
      console.error('[TOTP] Failed to generate QR code:', err);
      throw err;
    }
  }

  /**
   * Verify a 6-digit TOTP code.
   * Uses otplib which returns a boolean or object with valid property.
   *
   * @returns true if the code is valid for the given secret at the current time.
   */
  async verify(token: string, secret: string): Promise<boolean> {
    try {
      console.log(`[TOTP-verify] Verifying token length: ${token.length}, secret length: ${secret.length}`);
      
      // otplib verify returns boolean directly
      const result = verify({ secret, token });
      console.log(`[TOTP-verify] Result:`, result);
      
      return Boolean(result);
    } catch (err) {
      console.error(`[TOTP-verify] Error:`, err);
      return false;
    }
  }
}

// Export singleton instance
export const totpService = new TotpService();
