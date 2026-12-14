/**
 * Feature-level providers for auth module.
 * These are only loaded when the auth routes are accessed,
 * allowing heavy dependencies like animations to be lazy-loaded.
 */

import { EnvironmentProviders, Provider } from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

export const AUTH_FEATURE_PROVIDERS: (Provider | EnvironmentProviders)[] = [
  // Provide animations async at feature level - only loaded when login is accessed
  provideAnimationsAsync(),
];
