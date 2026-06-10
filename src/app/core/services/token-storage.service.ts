import { Injectable } from '@angular/core';

const ACCESS_KEY = 'tm_access_token';
const REFRESH_KEY = 'tm_refresh_token';

@Injectable({ providedIn: 'root' })
export class TokenStorageService {

  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }

  get refreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY);
  }

  setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  }

  clear(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }

  /** Expiry of the access token in epoch-ms, or null if missing/undecodable. */
  get accessTokenExpiry(): number | null {
    return this.decodeExp(this.accessToken);
  }

  /** Expiry of the refresh token in epoch-ms, or null if missing/undecodable. */
  get refreshTokenExpiry(): number | null {
    return this.decodeExp(this.refreshToken);
  }

  /** The session is alive only while the refresh token is still valid (access can be renewed from it). */
  isRefreshTokenValid(): boolean {
    const exp = this.refreshTokenExpiry;
    return exp !== null && exp > Date.now();
  }

  /** Reads the `exp` claim (seconds) from a JWT payload and returns it in epoch-ms. */
  private decodeExp(token: string | null): number | null {
    if (!token) {
      return null;
    }
    const parts = token.split('.');
    if (parts.length < 2) {
      return null;
    }
    try {
      // JWT uses base64url; convert to standard base64 before decoding.
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
      const payload = JSON.parse(atob(padded)) as { exp?: number };
      return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
    } catch {
      return null;
    }
  }
}
