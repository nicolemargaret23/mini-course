import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../environments/environment';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService, SESSION_STORAGE_KEY } from './auth/auth.service';

@Component({ selector: 'app-dummy', template: '<p class="dummy">page</p>' })
class Dummy {}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'plain', component: Dummy },
          { path: 'bare', component: Dummy, data: { bare: true } },
          {
            path: 'nested',
            data: { bare: true },
            children: [{ path: 'child', component: Dummy }],
          },
        ]),
      ],
    }).compileComponents();
  });

  const open = async (url: string) => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should show the app name and an Add course button', async () => {
    const el = await open('/plain');
    expect(el.querySelector('h1')?.textContent).toContain('Course Catalog');
    expect(el.querySelector('button')?.textContent).toContain('Add course');
    expect(el.querySelector('app-backdrop')).not.toBeNull();
    expect(el.querySelector('main')?.classList).toContain('container');
  });

  it('hides the header, Add course and the backdrop on a bare route, but keeps the page and toasts', async () => {
    const el = await open('/bare');
    expect(el.querySelector('header')).toBeNull();
    expect(el.querySelector('app-backdrop')).toBeNull();
    expect(el.querySelector('button')).toBeNull();
    expect(el.querySelector('.dummy')).not.toBeNull();
    expect(el.querySelector('app-toasts')).not.toBeNull();
    expect(el.querySelector('a.skip-link')).not.toBeNull();
    const main = el.querySelector('main')!;
    expect(main.classList).not.toContain('container');
    expect(main.classList).toContain('bare');
  });

  it('finds the bare flag on a parent route (the sign-in layout is the parent)', async () => {
    const el = await open('/nested/child');
    expect(el.querySelector('header')).toBeNull();
    expect(el.querySelector('.dummy')).not.toBeNull();
  });

  it('brings the header back when leaving a bare route', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/bare');
    await fixture.whenStable();
    await router.navigateByUrl('/plain');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('header')).not.toBeNull();
  });

  it('shows no header before the first navigation has finished', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('header')).toBeNull();
  });
});

describe('App sign out', () => {
  afterEach(() => localStorage.clear());

  it('clears tokens, courses, topics and posts, then loads afresh after the next sign in', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(AuthService);
    const signIn = (email: string) => {
      auth.login(email, 'pw').subscribe();
      http
        .expectOne(`${environment.apiOrigin}/api/auth/login`)
        .flush({ accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 3600 });
    };
    const fixture = TestBed.createComponent(App);
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const base = `${environment.apiUrl}/7`;
    const profile = (email: string) =>
      http
        .expectOne(`${environment.apiOrigin}/api/profile`)
        .flush({ email, displayName: null, avatar: null, avatarUrl: null });

    signIn('first@example.com');
    await router.navigateByUrl('/courses/7');
    await settle();
    profile('first@example.com');
    http.expectOne(base).flush({ id: 7, title: 'Secret course', description: null });
    await settle();
    http.expectOne(`${base}/topics`).flush([{ id: 1, name: 'Secret topic', postCount: 0 }]);
    http.expectOne(`${base}/posts`).flush([]);
    await settle();
    expect(el.textContent).toContain('first@example.com');
    expect(el.textContent).toContain('Secret topic');

    (el.querySelector('a.edit') as HTMLAnchorElement).click();
    await settle();
    profile('first@example.com');
    await settle();
    Array.from(el.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Sign out')!
      .click();
    await settle();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(router.url).toBe('/login');
    expect(el.textContent).not.toContain('Secret');

    signIn('new@example.com');
    await router.navigateByUrl('/');
    await settle();
    profile('new@example.com');
    http.expectOne(environment.apiUrl).flush([]);
    await settle();
    expect(el.textContent).toContain('No courses yet');
    expect(el.querySelector('app-empty-state a')?.textContent).toContain('Add course');
    http.verify();
  });
});
