import { Injectable } from '@angular/core';
import { generateSecret, generate, verify, generateURI } from 'otplib';
import QRCode from 'qrcode';

/** Application name shown in Google Authenticator */
const ISSUER = 'MotoWorkshop CRM';

/**
 * TotpService — wraps otplib v13 for browser-safe TOTP operations.
 *
 * Usage:
 *  - generateSecret()      → creates a fresh Base32 secret
 *  - getQrCodeDataUrl()    → renders a QR-code PNG for Google Authenticator setup
 *  - verify()              → validates a 6-digit code against a stored secret
 */
@Injectable() // Lazy loaded at feature level
export class TotpService {
  // ─── Secret generation ─────────────────────────────────────────────────────

  /** Generate a new random Base32 TOTP secret (20 bytes = 160-bit). */
  generateSecret(): string {
    console.log('[TOTP] Generating new secret...');
    const secret = generateSecret();
    console.log('[TOTP] Secret generated:', secret ? `OK (length: ${secret.length})` : 'FAILED');
    return secret;
  }

  // ─── QR-code ───────────────────────────────────────────────────────────────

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
      return QRCode.toDataURL(uri, { width: 256, margin: 2 });
    } catch (err) {
      console.error('[TOTP] Failed to generate QR code:', err);
      throw err;
    }
  }

  // ─── Verification ──────────────────────────────────────────────────────────

  /**
   * Verify a 6-digit TOTP code.
   * Uses otplib v13 API which returns VerifyResult with { valid: boolean, ... }
   *
   * @returns true if the code is valid for the given secret at the current time.
   */
  async verify(token: string, secret: string): Promise<boolean> {
    try {
      console.log(`[TOTP-verify] Verifying token length: ${token.length}, secret length: ${secret.length}`);
      const result = await verify({ secret, token });
      console.log(`[TOTP-verify] Result:`, result);
      return result.valid === true;
    } catch (err) {
      console.error(`[TOTP-verify] Error:`, err);
      return false;
    }
  }
}

