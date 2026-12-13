import { inject } from '@angular/core';
import {
  HttpRequest,
  HttpHandlerFn,
  HttpEvent,
  HttpErrorResponse,
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';

/**
 * Functional HTTP interceptor that adds Authorization header to all requests.
 * Also handles 401 responses by signing out the user.
 * 
 * This is the modern Angular 15+ approach using HttpInterceptorFn instead of class-based interceptors.
 */
export function authInterceptor(
  request: HttpRequest<any>,
  next: HttpHandlerFn
): Observable<HttpEvent<any>> {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Skip adding token to auth endpoints
  if (shouldSkipToken(request.url)) {
    return next(request).pipe(
      catchError((error: HttpErrorResponse) => {
        return throwError(() => error);
      })
    );
  }

  // Get token from sessionStorage
  const token = getToken();

  // Clone request and add Authorization header
  if (token) {
    request = request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      // Handle 401 Unauthorized
      if (error.status === 401) {
        authService.signOut();
        router.navigateByUrl('/login');
      }
      return throwError(() => error);
    })
  );
}

/**
 * Determine if this request should skip the authorization token.
 * Skip for auth endpoints and external APIs.
 */
function shouldSkipToken(url: string): boolean {
  // Skip auth endpoints
  if (url.includes('/auth')) {
    return true;
  }
  // Skip external APIs (e.g., Groq)
  if (url.startsWith('https://')) {
    return true;
  }
  return false;
}

/**
 * Get token from sessionStorage.
 * Token is stored after successful TOTP verification.
 */
function getToken(): string | null {
  try {
    return sessionStorage.getItem('auth_token') || null;
  } catch (error) {
    console.error('[Auth] Failed to get token from sessionStorage:', error);
    return null;
  }
}
