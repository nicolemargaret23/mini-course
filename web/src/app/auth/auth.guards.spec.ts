import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService, SESSION_STORAGE_KEY } from './auth.service';
import { routes } from '../app.routes';

describe('route guards', () => {
  let router: Router;
  let auth: AuthService;

  const run = (guard: typeof authGuard, url: string) =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => localStorage.clear());

  const signIn = () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ email: 'a@b.co', accessToken: 'x', refreshToken: 'y' }),
    );
    auth.restore();
  };

  describe('authGuard', () => {
    it('lets a signed-in user through', () => {
      signIn();
      expect(run(authGuard, '/courses/7')).toBe(true);
    });

    it('sends a signed-out user to /login with the page they asked for as returnUrl', () => {
      const result = run(authGuard, '/courses/7?tab=files#posts') as UrlTree;
      expect(result).toBeInstanceOf(UrlTree);
      expect(router.serializeUrl(result)).toBe(
        '/login?returnUrl=%2Fcourses%2F7%3Ftab%3Dfiles%23posts',
      );
    });
  });

  describe('guestGuard', () => {
    it('lets a signed-out user see /login and /register', () => {
      expect(run(guestGuard, '/login')).toBe(true);
    });

    it('sends a signed-in user to /', () => {
      signIn();
      const result = run(guestGuard, '/login') as UrlTree;
      expect(result).toBeInstanceOf(UrlTree);
      expect(router.serializeUrl(result)).toBe('/');
    });
  });

  describe('route table', () => {
    const guardsOf = (path: string) => routes.find((r) => r.path === path)?.canActivate;

    it.each(['', 'courses/new', 'courses/:id', 'courses/:id/edit'])(
      'the course route "%s" uses authGuard',
      (path) => expect(guardsOf(path)).toEqual([authGuard]),
    );

    // /login and /register are children of one layout route that carries the guard and the `bare` flag.
    const layout = () => routes.find((r) => r.children && r.path === '');

    it('/login and /register share one layout route that uses guestGuard and nothing else', () => {
      expect(layout()?.canActivate).toEqual([guestGuard]);
    });

    it('the layout is marked bare, so the app shell hides its header and backdrop', () => {
      expect(layout()?.data).toEqual({ bare: true });
    });

    it.each(['login', 'register'])(
      '"%s" is a child of the layout with no guard of its own',
      (path) => {
        const child = layout()?.children?.find((r) => r.path === path);
        expect(child).toBeDefined();
        expect(child?.canActivate).toBeUndefined();
      },
    );

    it('no course route is bare', () => {
      for (const path of ['', 'courses/new', 'courses/:id', 'courses/:id/edit']) {
        expect(routes.find((r) => r.path === path && !r.children)?.data).toBeUndefined();
      }
    });

    it('courses/new is still listed before courses/:id', () => {
      const paths = routes.map((r) => r.path);
      expect(paths.indexOf('courses/new')).toBeLessThan(paths.indexOf('courses/:id'));
    });
  });
});
