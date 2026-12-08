import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, throwError } from "rxjs";
import { catchError, tap } from "rxjs/operators";

const API_URL = "/api/auth";
const TOKEN_KEY = "rassa_access_token";
const USER_KEY = "rassa_user";
const SELECTED_PROFILE_KEY = "rassa_selected_profile";

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user: { id: string; email: string };
  accessToken: string;
}

export interface CurrentUser {
  userId: string;
  email: string;
}

function parseJwt(token: string): CurrentUser | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload));
    return { userId: decoded.userId || decoded.sub, email: decoded.email };
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    const exp = payload.exp;
    if (!exp) return true;
    return Date.now() >= exp * 1000;
  } catch {
    return true;
  }
}

@Injectable({ providedIn: "root" })
export class AuthService {
  constructor(private http: HttpClient) {}

  register(credentials: AuthCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/register`, credentials).pipe(
      tap((res) => this.storeSession(res.accessToken, res.user)),
      catchError((err) => throwError(() => err))
    );
  }

  login(credentials: AuthCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/login`, credentials).pipe(
      tap((res) => this.storeSession(res.accessToken, res.user)),
      catchError((err) => throwError(() => err))
    );
  }

  private storeSession(token: string, user: { id: string; email: string }): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  /**
   * Logout only clears the active session. Per-user application state stays
   * stored under keys scoped to the user id, so switching accounts in the same
   * browser never leaks another user's profile or onboarding state.
   */
  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  getToken(): string | null {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    if (isTokenExpired(token)) {
      this.logout();
      return null;
    }
    return token;
  }

  getCurrentUser(): CurrentUser | null {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        // fall through to token decode
      }
    }
    const token = this.getToken();
    return token ? parseJwt(token) : null;
  }

  isAuthenticated(): boolean {
    return this.getToken() !== null;
  }

  /* ------------------------------------------------------------------ */
  /* Per-user state (isolated by user id)                                */
  /* ------------------------------------------------------------------ */

  private stateKey(name: string): string {
    const user = this.getCurrentUser();
    return `rassa_${user ? user.userId : "anonymous"}_${name}`;
  }

  getState<T>(name: string): T | null {
    const raw = localStorage.getItem(this.stateKey(name));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  setState<T>(name: string, value: T): void {
    localStorage.setItem(this.stateKey(name), JSON.stringify(value));
  }

  isOnboarded(): boolean {
    return this.getState<boolean>("onboarded") === true;
  }

  setOnboarded(value: boolean): void {
    this.setState("onboarded", value);
  }

  /* ------------------------------------------------------------------ */
  /* Pre-auth selected persona                                           */
  /* ------------------------------------------------------------------ */

  getSelectedProfile(): string | null {
    return localStorage.getItem(SELECTED_PROFILE_KEY);
  }

  setSelectedProfile(profile: string): void {
    localStorage.setItem(SELECTED_PROFILE_KEY, profile);
  }
}
