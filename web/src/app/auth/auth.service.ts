import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { finalize, map, Observable, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface CurrentUser {
  email: string;
}

/** What /api/auth/login and /api/auth/refresh return (ASP.NET Core Identity API endpoints). */
interface TokenResponse {
  tokenType: string;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

interface Session {
  email: string;
  accessToken: string;
  refreshToken: string;
}

export const SESSION_STORAGE_KEY = 'courseCatalog.session';

/**
 * Who is signed in, and the tokens that prove it. Tokens live in localStorage (documented trade-off:
 * any script on this origin can read them). Pages call register/login/logout; the HTTP interceptor calls refresh.
 */
@Service()
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authUrl = `${environment.apiOrigin}/api/auth`;
  private readonly session = signal<Session | null>(null);
  private refreshInFlight: Observable<void> | null = null;

  readonly currentUser = computed<CurrentUser | null>(() => {
    const s = this.session();
    return s ? { email: s.email } : null;
  });
  readonly isSignedIn = computed(() => this.session() !== null);

  /** Reads a saved session from localStorage. Runs once at start-up (app.config.ts), before the first navigation and its guards. */
  restore(): void {
    this.session.set(readStoredSession());
  }

  /** The access token to send, or null when signed out. */
  accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /** Creates the account only. It does not sign in: the register page calls login() afterwards. */
  register(email: string, password: string): Observable<void> {
    return this.http.post<void>(`${this.authUrl}/register`, { email, password });
  }

  login(email: string, password: string): Observable<void> {
    return this.http.post<TokenResponse>(`${this.authUrl}/login`, { email, password }).pipe(
      tap((res) =>
        this.setSession({ email, accessToken: res.accessToken, refreshToken: res.refreshToken }),
      ),
      map(() => undefined),
    );
  }

  /** Clears the session on this device. The API has no sign-out endpoint, so nothing is sent. */
  logout(): void {
    this.refreshInFlight = null;
    this.setSession(null);
  }

  /**
   * Swaps the refresh token for new tokens. Callers that ask while a refresh is already running
   * share that one request, so parallel 401s cause one refresh, not several.
   * Errors if there is no refresh token or the API refuses it.
   */
  refresh(): Observable<void> {
    if (this.refreshInFlight) return this.refreshInFlight;
    const current = this.session();
    if (!current) return throwError(() => new Error('Not signed in.'));

    const call = this.http
      .post<TokenResponse>(`${this.authUrl}/refresh`, { refreshToken: current.refreshToken })
      .pipe(
        tap((res) => {
          // Signed out while the request was running: do not bring the session back.
          const now = this.session();
          if (!now) return;
          this.setSession({ ...now, accessToken: res.accessToken, refreshToken: res.refreshToken });
        }),
        map(() => undefined),
        finalize(() => {
          if (this.refreshInFlight === call) this.refreshInFlight = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    this.refreshInFlight = call;
    return call;
  }

  private setSession(next: Session | null): void {
    this.session.set(next);
    writeStoredSession(next);
  }
}

// localStorage can throw (private mode, storage full, blocked by the browser): never let that break the app.
function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Session> | null;
    if (
      value &&
      typeof value.email === 'string' &&
      typeof value.accessToken === 'string' &&
      typeof value.refreshToken === 'string' &&
      value.accessToken &&
      value.refreshToken
    ) {
      return { email: value.email, accessToken: value.accessToken, refreshToken: value.refreshToken };
    }
  } catch {
    // unreadable or not JSON: start signed out
  }
  return null;
}

function writeStoredSession(session: Session | null): void {
  try {
    if (session) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // the session still works until the page is closed
  }
}
