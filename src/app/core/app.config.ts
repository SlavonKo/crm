import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideAppTransloco } from './transloco.config';
import { routes } from '../app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { FirebaseService } from './firebase/firebase.service';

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
    // withInterceptors registers functional interceptors (Angular 15+ approach)
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor])
    ),

    // ── UI & i18n ─────────────────────────────────────────────────────────────
    provideAnimationsAsync(),
    provideAppTransloco(),

    // ── Firebase ─────────────────────────────────────────────────────────────
    // Initialize Firebase service (singleton, provided in root)
    FirebaseService,
  ],
};
