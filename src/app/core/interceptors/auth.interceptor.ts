import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthResponse } from '../models/user.model';
import { AuthService } from '../services/auth.service';
import { TokenStorageService } from '../services/token-storage.service';

// Shared refresh state across concurrent 401s
let isRefreshing = false;
const refreshResult$ = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStorage = inject(TokenStorageService);
  const authService = inject(AuthService);

  const isAuthEndpoint = req.url.includes('/auth/login')
    || req.url.includes('/auth/register')
    || req.url.includes('/auth/refresh')
    || req.url.includes('/auth/forgot-password')
    || req.url.includes('/auth/reset-password');

  const authReq = attachToken(req, tokenStorage.accessToken, isAuthEndpoint);

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isAuthEndpoint) {
        if (tokenStorage.refreshToken) {
          return handle401(req, next, authService);
        }
        // 401 with no refresh token to fall back on → the session is gone, force to login.
        authService.forceLogout();
      }
      return throwError(() => error);
    })
  );
};

function attachToken(req: HttpRequest<unknown>, token: string | null, skip: boolean): HttpRequest<unknown> {
  if (!token || skip) {
    return req;
  }
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

function handle401(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  authService: AuthService
): Observable<any> {
  if (isRefreshing) {
    return refreshResult$.pipe(
      filter(token => token !== null),
      take(1),
      switchMap(token => next(attachToken(req, token, false)))
    );
  }

  isRefreshing = true;
  refreshResult$.next(null);

  return authService.refresh().pipe(
    switchMap((res: AuthResponse) => {
      isRefreshing = false;
      refreshResult$.next(res.accessToken);
      return next(attachToken(req, res.accessToken, false));
    }),
    catchError(err => {
      isRefreshing = false;
      // Refresh failed → session can no longer be renewed; clear everything and go to login.
      authService.forceLogout();
      return throwError(() => err);
    })
  );
}
