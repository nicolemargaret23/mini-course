import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

@Component({ selector: 'app-dummy', template: '<p class="dummy">page</p>' })
class Dummy {}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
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
