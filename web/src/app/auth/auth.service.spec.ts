import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AuthService, SESSION_STORAGE_KEY } from './auth.service';

const authUrl = `${environment.apiOrigin}/api/auth`;
const tokens = (n: number) => ({
  tokenType: 'Bearer',
  accessToken: `access-${n}`,
  expiresIn: 3600,
  refreshToken: `refresh-${n}`,
});
const saved = () => JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? 'null');

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  const signIn = () => {
    auth.login('a@b.co', 'Passw0rd!').subscribe();
    http.expectOne(`${authUrl}/login`).flush(tokens(1));
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('starts signed out', () => {
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
    expect(auth.accessToken()).toBeNull();
  });

  it('register() does POST /api/auth/register with email and password and does not sign in', () => {
    let done = false;
    auth.register('a@b.co', 'Passw0rd!').subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${authUrl}/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.co', password: 'Passw0rd!' });
    req.flush(null);
    expect(done).toBe(true);
    expect(auth.isSignedIn()).toBe(false);
  });

  it('login() does POST /api/auth/login, signs in and saves the session', () => {
    let done = false;
    auth.login('a@b.co', 'Passw0rd!').subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${authUrl}/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.co', password: 'Passw0rd!' });
    req.flush(tokens(1));

    expect(done).toBe(true);
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.currentUser()).toEqual({ email: 'a@b.co' });
    expect(auth.accessToken()).toBe('access-1');
    expect(saved()).toEqual({ email: 'a@b.co', accessToken: 'access-1', refreshToken: 'refresh-1' });
  });

  it('a failed login leaves the user signed out and reaches the caller', () => {
    let status = 0;
    auth.login('a@b.co', 'nope').subscribe({ error: (e) => (status = e.status) });
    http.expectOne(`${authUrl}/login`).flush({ detail: 'Failed' }, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(auth.isSignedIn()).toBe(false);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('logout() clears the signals and the saved session without calling the API', () => {
    signIn();
    auth.logout();
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    http.expectNone(() => true);
  });

  it('refresh() sends the refresh token and keeps the new tokens and the email', () => {
    signIn();
    let done = false;
    auth.refresh().subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${authUrl}/refresh`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ refreshToken: 'refresh-1' });
    req.flush(tokens(2));

    expect(done).toBe(true);
    expect(auth.accessToken()).toBe('access-2');
    expect(auth.currentUser()).toEqual({ email: 'a@b.co' });
    expect(saved()).toEqual({ email: 'a@b.co', accessToken: 'access-2', refreshToken: 'refresh-2' });
  });

  it('refresh() called twice at once makes one request and both callers get the result', () => {
    signIn();
    let first = false;
    let second = false;
    auth.refresh().subscribe({ complete: () => (first = true) });
    auth.refresh().subscribe({ complete: () => (second = true) });
    http.expectOne(`${authUrl}/refresh`).flush(tokens(2));
    expect(first && second).toBe(true);

    // The next refresh, after the first one finished, is a new request.
    auth.refresh().subscribe();
    http.expectOne(`${authUrl}/refresh`).flush(tokens(3));
    expect(auth.accessToken()).toBe('access-3');
  });

  it('refresh() errors when the API refuses it, and keeps the old session (the interceptor signs out)', () => {
    signIn();
    let status = 0;
    auth.refresh().subscribe({ error: (e) => (status = e.status) });
    http.expectOne(`${authUrl}/refresh`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(auth.accessToken()).toBe('access-1');
  });

  it('refresh() errors without a request when nobody is signed in', () => {
    let failed = false;
    auth.refresh().subscribe({ error: () => (failed = true) });
    expect(failed).toBe(true);
    http.expectNone(() => true);
  });

  it('a refresh that finishes after logout does not bring the session back', () => {
    signIn();
    auth.refresh().subscribe();
    const req = http.expectOne(`${authUrl}/refresh`);
    auth.logout();
    req.flush(tokens(2));
    expect(auth.isSignedIn()).toBe(false);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  describe('restore()', () => {
    it('signs in again from a saved session', () => {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ email: 'a@b.co', accessToken: 'x', refreshToken: 'y' }),
      );
      auth.restore();
      expect(auth.isSignedIn()).toBe(true);
      expect(auth.currentUser()).toEqual({ email: 'a@b.co' });
      expect(auth.accessToken()).toBe('x');
    });

    it('stays signed out when nothing is saved', () => {
      auth.restore();
      expect(auth.isSignedIn()).toBe(false);
    });

    it.each([
      ['text that is not JSON', 'not json'],
      ['JSON of the wrong shape', JSON.stringify({ email: 'a@b.co' })],
      ['empty tokens', JSON.stringify({ email: 'a@b.co', accessToken: '', refreshToken: '' })],
      ['null', 'null'],
    ])('stays signed out for %s', (_name, value) => {
      localStorage.setItem(SESSION_STORAGE_KEY, value);
      auth.restore();
      expect(auth.isSignedIn()).toBe(false);
    });

    it('stays signed out when localStorage throws', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      expect(() => auth.restore()).not.toThrow();
      expect(auth.isSignedIn()).toBe(false);
    });
  });

  it('login still works for this visit when localStorage cannot be written', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    signIn();
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.accessToken()).toBe('access-1');
  });
});
