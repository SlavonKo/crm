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

  // Skip adding token to auth endpoints and external APIs
  if (shouldSkipToken(request.url)) {
    return next(request).pipe(
      catchError((error: HttpErrorResponse) => {
        return throwError(() => error);
      })
    );
  }

  // Get current user and token
  const user = authService.currentUser();
  const token = getToken(user);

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
  if (url.includes('/api/auth')) {
    return true;
  }
  // Skip external APIs (e.g., Groq)
  if (url.startsWith('https://')) {
    return true;
  }
  return false;
}

/**
 * Generate or retrieve the token to send.
 * For development, use specific mock tokens based on user role.
 * In production, this would be a real JWT or Firebase token.
 */
function getToken(user: any): string | null {
  if (!user || !user.uid) {
    return null;
  }

  // For development, use specific mock tokens based on user role
  // In production, this would be managed by Firebase Auth or similar
  if (user.role === 'admin') {
    return 'admin-token';
  }
  if (user.role === 'technician') {
    return 'tech-token';
  }

  // For any other case, create a simple dev token
  // The backend will accept any token and create a dev user
  return `dev-token-${user.uid}`;
}
