import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideAppTransloco } from './transloco.config';
import { routes } from '../app.routes';
import { authInterceptor } from './auth/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    // ── Zoneless Angular 22 ──────────────────────────────────────────────────
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),

    // ── Routing ──────────────────────────────────────────────────────────────
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions(),
    ),

    // ── HTTP (used by AiService for Groq calls) ───────────────────────────────
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor])
    ),

    // ── i18n ──────────────────────────────────────────────────────────────────
    provideAppTransloco(),

    // ── Animations ────────────────────────────────────────────────────────────
    // Lazy loaded on demand - most pages don't need animations immediately
    // Can be loaded via provideAnimationsAsync() when needed in route providers
  ],
};
