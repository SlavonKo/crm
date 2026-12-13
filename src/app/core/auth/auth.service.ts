import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { User } from '../../data/models/user.model';
import { UserRole } from '../../data/enums/user-role.enum';
import { TotpService } from './totp.service';
import { ConfigService } from '../config.service';

// ─────────────────────────────────────────────────────────────────────────────
// Storage keys
// ─────────────────────────────────────────────────────────────────────────────

/** sessionStorage key for the authenticated user session. */
const SESSION_KEY = 'crm_user';

/** sessionStorage key for auth token */
const TOKEN_KEY = 'auth_token';

/** Cookie name for remembering the last used email. */
const REMEMBERED_EMAIL_COOKIE = 'crm_email';

/** Days to keep the remembered-email cookie. */
const REMEMBERED_EMAIL_TTL_DAYS = 30;

// ─────────────────────────────────────────────────────────────────────────────

/** Auth flow steps */
export type AuthStep = 'credentials' | 'totp' | 'setup-totp' | 'authenticated';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly #totp   = inject(TotpService);
  readonly #router = inject(Router);
  readonly #http   = inject(HttpClient);
  readonly #config = inject(ConfigService);

  #apiUrl: string;

  constructor() {
    this.#apiUrl = `${this.#config.apiBaseUrl}/auth`;
  }

  // ─── State ─────────────────────────────────────────────────────────────────

  readonly currentUser     = signal<User | null>(this.#loadSession());
  readonly isLoading       = signal(false);
  readonly authError       = signal<string | null>(null);

  /** Tracks which step of the 2FA flow the user is currently in. */
  readonly authStep        = signal<AuthStep>('credentials');

  /** Holds the partially-verified user (passed step 1) until TOTP is confirmed. */
  readonly #pendingUser    = signal<User | null>(null);

  /** Holds the QR code from backend during first-time setup. */
  readonly pendingQrCode   = signal<string | null>(null);

  /** Current session ID from backend (for TOTP verification) */
  readonly #sessionId      = signal<string | null>(null);

  // ─── Derived state ─────────────────────────────────────────────────────────

  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isAdmin         = computed(() => this.currentUser()?.role === UserRole.ADMIN);
  readonly currentUid      = computed(() => this.currentUser()?.uid ?? null);

  // ─── Step 1: credentials ───────────────────────────────────────────────────

  /**
   * Validate email + password on backend.
   * Returns the next auth step, or null on failure.
   */
  async validateCredentials(email: string, password: string): Promise<AuthStep | null> {
    this.authError.set(null);
    this.isLoading.set(true);

    try {
      const response = await firstValueFrom(
        this.#http.post<any>(`${this.#apiUrl}/login`, {
          email: email.trim().toLowerCase(),
          password,
        })
      );

      console.log('[Auth] Login response:', response);

      // Store session ID for next step
      this.#sessionId.set(response.sessionId);

      // If first-time setup, store QR code
      if (response.step === 'setup-totp' && response.qrCode) {
        this.pendingQrCode.set(response.qrCode);
      }

      // Store minimal user info for now
      this.#pendingUser.set({
        uid: response.email,
        displayName: email,
        email: response.email,
        phoneNumber: '',
        role: UserRole.ADMIN,
        totpConfigured: response.totpConfigured,
        createdAt: new Date(),
        lastLoginAt: new Date(),
      });

      this.#saveRememberedEmail(response.email);
      this.authStep.set(response.step);

      return response.step;
    } catch (error: any) {
      console.error('[Auth] Credentials error:', error);
      this.authError.set(
        error.error?.message || 'Невірний email або пароль.'
      );
      return null;
    } finally {
      this.isLoading.set(false);
    }
  }

  // ─── Step 2a: first-time TOTP setup ────────────────────────────────────────

  /**
   * Confirm first-time TOTP setup by verifying the code.
   */
  async confirmTotpSetup(code: string): Promise<boolean> {
    const user = this.#pendingUser();
    const sessionId = this.#sessionId();

    if (!user?.email || !sessionId) {
      this.authError.set('Сесія застаріла. Поверніться до початку.');
      return false;
    }

    this.isLoading.set(true);

    try {
      const response = await firstValueFrom(
        this.#http.post<any>(
          `${this.#apiUrl}/confirm-totp-setup`,
          {
            email: user.email,
            code,
          },
          {
            headers: { 'X-Session-Id': sessionId },
          }
        )
      );

      console.log('[Auth] TOTP setup confirmed');

      if (response.success && response.token && response.user) {
        // Save token to sessionStorage
        sessionStorage.setItem(TOKEN_KEY, response.token);

        // Complete sign-in
        const completeUser: User = {
          uid: response.user.uid,
          displayName: response.user.displayName,
          email: response.user.email,
          phoneNumber: '',
          role: UserRole.ADMIN,
          totpConfigured: true,
          createdAt: new Date(),
          lastLoginAt: new Date(),
        };

        this.#completeSignIn(completeUser);
        return true;
      }

      this.authError.set('Не вдалося завершити налаштування TOTP.');
      return false;
    } catch (error: any) {
      console.error('[Auth] Confirm TOTP error:', error);
      this.authError.set(
        error.error?.message || 'Невірний код. Спробуйте ще раз.'
      );
      return false;
    } finally {
      this.isLoading.set(false);
    }
  }

  // ─── Step 2b: regular TOTP verification ────────────────────────────────────

  /** Verify a 6-digit TOTP code for the pending user. */
  async verifyTotp(code: string): Promise<boolean> {
    const user = this.#pendingUser();
    const sessionId = this.#sessionId();

    if (!user?.email || !sessionId) {
      this.authError.set('Сесія застаріла. Поверніться до початку.');
      return false;
    }

    this.isLoading.set(true);

    try {
      const response = await firstValueFrom(
        this.#http.post<any>(
          `${this.#apiUrl}/verify-totp`,
          {
            email: user.email,
            code,
          },
          {
            headers: { 'X-Session-Id': sessionId },
          }
        )
      );

      console.log('[Auth] TOTP verified');

      if (response.success && response.token && response.user) {
        // Save token to sessionStorage
        sessionStorage.setItem(TOKEN_KEY, response.token);

        // Complete sign-in
        const completeUser: User = {
          uid: response.user.uid,
          displayName: response.user.displayName,
          email: response.user.email,
          phoneNumber: '',
          role: UserRole.ADMIN,
          totpConfigured: true,
          createdAt: new Date(),
          lastLoginAt: new Date(),
        };

        this.#completeSignIn(completeUser);
        return true;
      }

      this.authError.set('Не вдалося верифікувати код.');
      return false;
    } catch (error: any) {
      console.error('[Auth] Verify TOTP error:', error);
      this.authError.set(
        error.error?.message || 'Невірний код. Спробуйте ще раз.'
      );
      return false;
    } finally {
      this.isLoading.set(false);
    }
  }

  // ─── Sign out ───────────────────────────────────────────────────────────────

  signOut(): void {
    this.currentUser.set(null);
    this.#pendingUser.set(null);
    this.authStep.set('credentials');
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    this.#clearRememberedEmail();
    this.#router.navigateByUrl('/login');
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  #completeSignIn(user: User): void {
    this.currentUser.set(user);
    this.#pendingUser.set(null);
    this.authStep.set('authenticated');
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }

  #loadSession(): User | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      parsed.createdAt   = new Date(parsed.createdAt);
      parsed.lastLoginAt = new Date(parsed.lastLoginAt);
      return parsed as User;
    } catch {
      return null;
    }
  }

  // ─── Remembered email (cookie) ──────────────────────────────────────────────

  /** Returns the email saved in the remember-me cookie, or null. */
  getRememberedEmail(): string | null {
    const match = document.cookie
      .split('; ')
      .find(row => row.startsWith(`${REMEMBERED_EMAIL_COOKIE}=`));
    return match ? decodeURIComponent(match.split('=')[1]) : null;
  }

  /** Saves the email in a persistent cookie (30 days, SameSite=Strict). */
  #saveRememberedEmail(email: string): void {
    const expires = new Date();
    expires.setDate(expires.getDate() + REMEMBERED_EMAIL_TTL_DAYS);
    document.cookie =
      `${REMEMBERED_EMAIL_COOKIE}=${encodeURIComponent(email)}` +
      `; expires=${expires.toUTCString()}` +
      `; path=/` +
      `; SameSite=Strict`;
  }

  /** Clears the remember-me cookie. */
  #clearRememberedEmail(): void {
    document.cookie =
      `${REMEMBERED_EMAIL_COOKIE}=` +
      `; expires=Thu, 01 Jan 1970 00:00:00 UTC` +
      `; path=/` +
      `; SameSite=Strict`;
  }
}
