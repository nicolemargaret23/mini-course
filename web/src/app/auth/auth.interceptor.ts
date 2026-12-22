import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast/toast.service';
import { AuthService } from './auth.service';

export const SESSION_EXPIRED_MESSAGE = 'Your session expired. Sign in again.';

const apiPrefix = `${environment.apiOrigin}/api/`.toLowerCase();
// These three never carry a token. Anything outside /api/ (for example /uploads) never does either.
const openEndpoints = ['login', 'register', 'refresh'].map((name) =>
  `${environment.apiOrigin}/api/auth/${name}`.toLowerCase(),
);

function wantsToken(url: string): boolean {
  const path = url.split(/[?#]/)[0].toLowerCase();
  return path.startsWith(apiPrefix) && !openEndpoints.includes(path);
}

function withToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * Adds the bearer token to our API calls. On a 401 it refreshes the tokens once (parallel 401s share that
 * one refresh) and sends the call again once. If that fails, it signs out and goes to /login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!wantsToken(req.url)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);
  const toasts = inject(ToastService);

  const endSession = () => {
    // Several calls can fail together; only the first one ends the session and speaks.
    if (!auth.isSignedIn()) return;
    auth.logout();
    toasts.show(SESSION_EXPIRED_MESSAGE, 'error');
    const here = router.url;
    const onAuthPage = here.startsWith('/login') || here.startsWith('/register');
    void router.navigate(['/login'], onAuthPage ? {} : { queryParams: { returnUrl: here } });
  };

  const retryOnce = () =>
    next(withToken(req, auth.accessToken() ?? '')).pipe(
      catchError((retryError: unknown) => {
        // A fresh token that is still refused: the session is over.
        if (isUnauthorized(retryError)) endSession();
        return throwError(() => retryError);
      }),
    );

  const sentWith = auth.accessToken();
  return next(sentWith ? withToken(req, sentWith) : req).pipe(
    catchError((error: unknown) => {
      if (!isUnauthorized(error) || !auth.isSignedIn()) return throwError(() => error);

      // Another call already refreshed while this one was in flight: just send it again with the new token.
      if (auth.accessToken() !== sentWith) return retryOnce();

      return auth.refresh().pipe(
        catchError(() => {
          endSession();
          return throwError(() => error);
        }),
        switchMap(() => retryOnce()),
      );
    }),
  );
};

function isUnauthorized(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 401;
}
