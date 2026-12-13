import { Injectable } from '@angular/core';

/**
 * Single source of truth for all runtime configuration values.
 *
 * NG_APP_* variables are resolved at build time from .env.local.
 * The Groq API key is intentionally absent here — it lives server-side
 * in backend/.env.local and is never sent to the browser.
 *
 * Usage:
 *   const config = inject(ConfigService);
 *   config.apiBaseUrl  // → '/api/v1' (proxied to Express backend)
 *   config.aiApiUrl    // → '/api/ai' (proxied to Express backend)
 */
@Injectable({ providedIn: 'root' })
export class ConfigService {
  private readonly env = (import.meta as unknown as { env: Record<string, string> }).env;

  // ─── API ───────────────────────────────────────────────────────────────────
  // In development, Angular's proxyConfig forwards /api/* → http://localhost:3001
  // In production, calls go to the full Backend URL on Render
  readonly apiBaseUrl = this.env['NG_APP_API_BASE_URL'] || '/api/v1';
  readonly aiApiUrl   = '/api/ai';

  // ─── App ───────────────────────────────────────────────────────────────────
  readonly appName        = 'MotoWorkshop CRM';
  /** Default VAT rate applied to new work orders */
  readonly defaultTaxRate = 0.20;

  // ─── Dev helpers ───────────────────────────────────────────────────────────
  readonly isDev = this.env['NG_APP_ENV'] !== 'production';
}
