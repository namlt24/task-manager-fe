import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, LoginRequest, RegisterRequest, User } from '../models/user.model';
import { TokenStorageService } from './token-storage.service';

// setTimeout uses a signed 32-bit delay; cap longer waits to avoid immediate overflow firing.
const MAX_TIMEOUT_MS = 2_147_483_647;

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly baseUrl = `${environment.apiUrl}/auth`;
  private readonly currentUserSig = signal<User | null>(null);

  readonly currentUser = this.currentUserSig.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSig() !== null);

  private autoLogoutTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private http: HttpClient,
    private tokenStorage: TokenStorageService,
    private router: Router
  ) {
    // Re-arm the proactive auto-logout when the app boots with an existing session (e.g. page reload).
    this.armAutoLogout();
  }

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, payload)
      .pipe(tap(res => this.handleAuth(res)));
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/register`, payload)
      .pipe(tap(res => this.handleAuth(res)));
  }

  refresh(): Observable<AuthResponse> {
    const refreshToken = this.tokenStorage.refreshToken;
    return this.http.post<AuthResponse>(`${this.baseUrl}/refresh`, { refreshToken })
      .pipe(tap(res => this.handleAuth(res)));
  }

  logout(): void {
    this.http.post(`${this.baseUrl}/logout`, {}).subscribe({
      next: () => this.clearSession(),
      error: () => this.clearSession()
    });
  }

  /**
   * Logs out locally without calling the server — used when the session is already dead
   * (refresh token expired/invalid). Shows an "expired" notice on the login screen.
   */
  forceLogout(): void {
    this.clearSession('expired');
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/forgot-password`, { email });
  }

  resetPassword(payload: { email: string; code: string; newPassword: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/reset-password`, payload);
  }

  loadCurrentUser(): Observable<User> {
    return this.http.get<User>(`${environment.apiUrl}/users/me`)
      .pipe(tap(user => this.currentUserSig.set(user)));
  }

  /** A session is alive only while the refresh token is still valid (access can be renewed from it). */
  hasValidSession(): boolean {
    return this.tokenStorage.isRefreshTokenValid();
  }

  private handleAuth(res: AuthResponse): void {
    this.tokenStorage.setTokens(res.accessToken, res.refreshToken);
    this.currentUserSig.set(res.user);
    this.armAutoLogout();
  }

  private clearSession(reason?: 'expired'): void {
    this.cancelAutoLogout();
    this.tokenStorage.clear();
    this.currentUserSig.set(null);
    this.router.navigate(['/login'], reason ? { queryParams: { expired: '1' } } : {});
  }

  /**
   * Schedules a proactive logout for the moment the refresh token expires — the point at which the
   * session can no longer be renewed. Each login/refresh re-arms it with the new token's expiry,
   * so an active user's session slides forward; an idle user is dropped exactly at expiry.
   */
  private armAutoLogout(): void {
    this.cancelAutoLogout();
    const expiry = this.tokenStorage.refreshTokenExpiry;
    if (expiry === null) {
      return;
    }
    const delay = expiry - Date.now();
    if (delay <= 0) {
      // Stale tokens left in storage but already expired → drop the session immediately.
      if (this.tokenStorage.refreshToken) {
        this.clearSession('expired');
      }
      return;
    }
    this.autoLogoutTimer = setTimeout(() => this.clearSession('expired'), Math.min(delay, MAX_TIMEOUT_MS));
  }

  private cancelAutoLogout(): void {
    if (this.autoLogoutTimer !== null) {
      clearTimeout(this.autoLogoutTimer);
      this.autoLogoutTimer = null;
    }
  }
}
