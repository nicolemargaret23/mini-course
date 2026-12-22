import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast/toast.service';
import { authInterceptor, SESSION_EXPIRED_MESSAGE } from './auth.interceptor';
import { AuthService, SESSION_STORAGE_KEY } from './auth.service';

const api = environment.apiOrigin;
const coursesUrl = `${api}/api/courses`;
const refreshUrl = `${api}/api/auth/refresh`;
const tokens = (n: number) => ({
  tokenType: 'Bearer',
  accessToken: `access-${n}`,
  expiresIn: 3600,
  refreshToken: `refresh-${n}`,
});
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: AuthService;
  let router: Router;
  let toasts: ToastService;
  let navigate: ReturnType<typeof vi.spyOn>;

  const signIn = () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ email: 'a@b.co', accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
    auth.restore();
  };
  const bearer = (req: TestRequest) => req.request.headers.get('Authorization');

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    toasts = TestBed.inject(ToastService);
    navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/courses/7');
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('Authorization header', () => {
    it('is added to calls under /api/', () => {
      signIn();
      client.get(coursesUrl).subscribe();
      client.get(`${coursesUrl}/7/posts/3/files/abc/link`).subscribe();
      const [a, b] = http.match(() => true);
      expect(bearer(a)).toBe('Bearer access-1');
      expect(bearer(b)).toBe('Bearer access-1');
      a.flush([]);
      b.flush({});
    });

    it.each(['login', 'register', 'refresh'])('is not added to /api/auth/%s', (name) => {
      signIn();
      client.post(`${api}/api/auth/${name}`, {}).subscribe();
      const req = http.expectOne(`${api}/api/auth/${name}`);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('is not added to /api/auth/login with a query string or different case', () => {
      signIn();
      client.post(`${api}/api/Auth/Login?x=1`, {}).subscribe();
      const req = http.expectOne(`${api}/api/Auth/Login?x=1`);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('is never added to /uploads', () => {
      signIn();
      client.get(`${api}/uploads/banners/abc.png`, { responseType: 'blob' }).subscribe();
      const req = http.expectOne(`${api}/uploads/banners/abc.png`);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush(new Blob());
    });

    it('is not added to another site', () => {
      signIn();
      client.get('https://example.com/api/courses').subscribe();
      const req = http.expectOne('https://example.com/api/courses');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush([]);
    });

    it('is left off when signed out', () => {
      client.get(coursesUrl).subscribe();
      const req = http.expectOne(coursesUrl);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush([]);
    });
  });

  describe('a 401', () => {
    it('refreshes once, sends the call again with the new token and returns its result', () => {
      signIn();
      let result: unknown;
      client.get(coursesUrl).subscribe((r) => (result = r));

      http.expectOne(coursesUrl).flush(null, unauthorized);
      const refresh = http.expectOne(refreshUrl);
      expect(refresh.request.body).toEqual({ refreshToken: 'refresh-1' });
      expect(refresh.request.headers.has('Authorization')).toBe(false);
      refresh.flush(tokens(2));

      const retry = http.expectOne(coursesUrl);
      expect(bearer(retry)).toBe('Bearer access-2');
      retry.flush([{ id: 1 }]);

      expect(result).toEqual([{ id: 1 }]);
      expect(auth.isSignedIn()).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('retries only once: a second 401 signs out instead of refreshing again', () => {
      signIn();
      let error: unknown;
      client.get(coursesUrl).subscribe({ error: (e) => (error = e) });

      http.expectOne(coursesUrl).flush(null, unauthorized);
      http.expectOne(refreshUrl).flush(tokens(2));
      http.expectOne(coursesUrl).flush(null, unauthorized);
      http.expectNone(refreshUrl);

      expect((error as { status: number }).status).toBe(401);
      expect(auth.isSignedIn()).toBe(false);
      expect(toasts.toasts().map((t) => t.message)).toEqual([SESSION_EXPIRED_MESSAGE]);
    });

    it('lets other errors from the retry through without signing out', () => {
      signIn();
      let status = 0;
      client.get(`${coursesUrl}/9`).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(`${coursesUrl}/9`).flush(null, unauthorized);
      http.expectOne(refreshUrl).flush(tokens(2));
      http.expectOne(`${coursesUrl}/9`).flush(null, { status: 404, statusText: 'Not Found' });

      expect(status).toBe(404);
      expect(auth.isSignedIn()).toBe(true);
    });

    it('does not touch errors that are not 401', () => {
      signIn();
      let status = 0;
      client.get(coursesUrl).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(coursesUrl).flush(null, { status: 500, statusText: 'Server Error' });
      http.expectNone(refreshUrl);
      expect(status).toBe(500);
      expect(auth.isSignedIn()).toBe(true);
    });

    it('when the refresh fails: signs out, shows the toast, goes to /login with returnUrl, and the caller gets the 401', () => {
      signIn();
      let error: unknown;
      client.get(coursesUrl).subscribe({ error: (e) => (error = e) });

      http.expectOne(coursesUrl).flush(null, unauthorized);
      http.expectOne(refreshUrl).flush(null, unauthorized);
      http.expectNone(coursesUrl);

      expect((error as { status: number }).status).toBe(401);
      expect(auth.isSignedIn()).toBe(false);
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
      const shown = toasts.toasts();
      expect(shown).toHaveLength(1);
      expect(shown[0]).toMatchObject({ message: 'Your session expired. Sign in again.', kind: 'error' });
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/courses/7' } });
    });

    it('does not add returnUrl when the user is already on /login', () => {
      vi.spyOn(router, 'url', 'get').mockReturnValue('/login?returnUrl=%2F');
      signIn();
      client.get(coursesUrl).subscribe({ error: () => undefined });
      http.expectOne(coursesUrl).flush(null, unauthorized);
      http.expectOne(refreshUrl).flush(null, unauthorized);
      expect(navigate).toHaveBeenCalledWith(['/login'], {});
    });

    it('parallel 401s share one refresh: three calls fail, one refresh request, each call is sent again once', () => {
      signIn();
      const results: unknown[] = [];
      for (const id of [1, 2, 3]) client.get(`${coursesUrl}/${id}`).subscribe((r) => results.push(r));
      for (const id of [1, 2, 3]) http.expectOne(`${coursesUrl}/${id}`).flush(null, unauthorized);

      const refreshes = http.match(refreshUrl);
      expect(refreshes).toHaveLength(1);
      refreshes[0].flush(tokens(2));

      for (const id of [1, 2, 3]) {
        const retry = http.expectOne(`${coursesUrl}/${id}`);
        expect(bearer(retry)).toBe('Bearer access-2');
        retry.flush({ id });
      }
      expect(results).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
    });

    it('parallel 401s with a failing refresh sign out once and show one toast', () => {
      signIn();
      const errors: number[] = [];
      for (const id of [1, 2]) {
        client.get(`${coursesUrl}/${id}`).subscribe({ error: (e) => errors.push(e.status) });
      }
      for (const id of [1, 2]) http.expectOne(`${coursesUrl}/${id}`).flush(null, unauthorized);

      const refreshes = http.match(refreshUrl);
      expect(refreshes).toHaveLength(1);
      refreshes[0].flush(null, unauthorized);

      expect(errors).toEqual([401, 401]);
      expect(toasts.toasts()).toHaveLength(1);
      expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('a call that was sent with the old token and fails after the refresh finished is just sent again (no second refresh)', () => {
      signIn();
      client.get(`${coursesUrl}/1`).subscribe();
      client.get(`${coursesUrl}/2`).subscribe();
      const first = http.expectOne(`${coursesUrl}/1`);
      const second = http.expectOne(`${coursesUrl}/2`);

      first.flush(null, unauthorized);
      http.expectOne(refreshUrl).flush(tokens(2));
      http.expectOne(`${coursesUrl}/1`).flush({});

      second.flush(null, unauthorized); // still carried access-1
      const retry = http.expectOne(`${coursesUrl}/2`);
      expect(bearer(retry)).toBe('Bearer access-2');
      retry.flush({});
      http.expectNone(refreshUrl);
    });

    it('a failed login is not retried and not treated as an expired session', () => {
      let status = 0;
      client.post(`${api}/api/auth/login`, {}).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(`${api}/api/auth/login`).flush(null, unauthorized);
      http.expectNone(refreshUrl);
      expect(status).toBe(401);
      expect(toasts.toasts()).toHaveLength(0);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('a 401 while signed out passes through: no refresh, no toast', () => {
      let status = 0;
      client.get(coursesUrl).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(coursesUrl).flush(null, unauthorized);
      http.expectNone(refreshUrl);
      expect(status).toBe(401);
      expect(toasts.toasts()).toHaveLength(0);
    });
  });
});
