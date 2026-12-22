import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../environments/environment';
import { LoginPage } from './login-page';

const loginUrl = `${environment.apiOrigin}/api/auth/login`;
const tokens = { tokenType: 'Bearer', accessToken: 'a', expiresIn: 3600, refreshToken: 'r' };

describe('LoginPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  const el = () => harness.routeNativeElement as HTMLElement;
  const field = (id: string) => el().querySelector<HTMLInputElement>(`#${id}`)!;
  const errors = () =>
    Array.from(el().querySelectorAll('.field-error'), (e) => e.textContent?.trim());
  const banner = () => el().querySelector('app-error-banner')?.textContent?.trim() ?? null;
  const button = () => el().querySelector<HTMLButtonElement>('button.submit')!;

  const open = async (url = '/login') => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', component: LoginPage }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, LoginPage);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  };

  const type = (id: string, value: string) => {
    const input = field(id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    harness.detectChanges();
    await harness.fixture.whenStable();
  };
  const fill = (email = 'nicole@example.com', password = 'Abc123!x') => {
    type('login-email', email);
    type('login-password', password);
  };

  afterEach(() => http.verify());

  it('shows the heading and the two fields', async () => {
    await open();
    expect(el().querySelector('h1')?.textContent).toBe('Sign in');
    expect(field('login-email').type).toBe('email');
    expect(field('login-password').type).toBe('password');
    expect(button().textContent).toContain('Sign in');
  });

  it('a blank submit shows both messages, sends nothing and focuses the first bad field', async () => {
    await open();
    await submit();
    expect(errors()).toEqual(['Email is required.', 'Password is required.']);
    expect(field('login-email').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field('login-email'));
  });

  it('a badly shaped email gets its own message', async () => {
    await open();
    fill('nicole', 'x');
    await submit();
    expect(errors()).toEqual(['Enter a valid email address.']);
  });

  it('signs in with the trimmed email and goes to the page it was asked for', async () => {
    await open('/login?returnUrl=%2Fcourses%2F7%23files');
    fill('  nicole@example.com  ');
    await submit();

    const req = http.expectOne(loginUrl);
    expect(req.request.body).toEqual({ email: 'nicole@example.com', password: 'Abc123!x' });
    req.flush(tokens);
    expect(navigate).toHaveBeenCalledWith('/courses/7#files');
  });

  it('goes to / when there is no returnUrl', async () => {
    await open();
    fill();
    await submit();
    http.expectOne(loginUrl).flush(tokens);
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/login'])(
    'ignores the unsafe returnUrl "%s"',
    async (bad) => {
      await open(`/login?returnUrl=${encodeURIComponent(bad)}`);
      fill();
      await submit();
      http.expectOne(loginUrl).flush(tokens);
      expect(navigate).toHaveBeenCalledWith('/');
    },
  );

  it('disables the button while signing in and ignores a second submit', async () => {
    await open();
    fill();
    await submit();
    harness.detectChanges();
    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('Signing in…');

    await submit();
    http.expectOne(loginUrl).flush(tokens); // only one request was sent (verify() checks the rest)
  });

  it('a wrong password shows a banner, not a field message, and re-enables the button', async () => {
    await open();
    fill();
    await submit();
    http
      .expectOne(loginUrl)
      .flush(
        { title: 'Unauthorized', detail: 'Failed' },
        { status: 401, statusText: 'Unauthorized' },
      );
    harness.detectChanges();

    expect(banner()).toContain('Wrong email or password.');
    expect(errors()).toEqual([]);
    expect(button().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('an unreachable API shows the network message in the banner', async () => {
    await open();
    fill();
    await submit();
    http.expectOne(loginUrl).error(new ProgressEvent('error'));
    harness.detectChanges();
    expect(banner()).toContain('Cannot reach the server. Is the API running?');
  });

  it('the banner clears when the form is sent again', async () => {
    await open();
    fill();
    await submit();
    http.expectOne(loginUrl).flush(null, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();
    expect(banner()).not.toBeNull();

    await submit();
    expect(banner()).toBeNull();
    http.expectOne(loginUrl).flush(tokens);
  });

  it('the link to Create an account keeps the returnUrl', async () => {
    await open('/login?returnUrl=%2Fcourses%2F7');
    const link = el().querySelector<HTMLAnchorElement>('a[href^="/register"]')!;
    expect(link.textContent).toContain('Create an account');
    expect(link.getAttribute('href')).toBe('/register?returnUrl=%2Fcourses%2F7');
  });
});
