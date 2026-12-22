import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../environments/environment';
import { RegisterPage } from './register-page';

const registerUrl = `${environment.apiOrigin}/api/auth/register`;
const loginUrl = `${environment.apiOrigin}/api/auth/login`;
const tokens = { tokenType: 'Bearer', accessToken: 'a', expiresIn: 3600, refreshToken: 'r' };
const validation = (errors: Record<string, string[]>) => ({
  title: 'One or more validation errors occurred.',
  status: 400,
  errors,
});
const bad = { status: 400, statusText: 'Bad Request' };

describe('RegisterPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  const el = () => harness.routeNativeElement as HTMLElement;
  const field = (id: string) => el().querySelector<HTMLInputElement>(`#register-${id}`)!;
  const errors = () =>
    Array.from(el().querySelectorAll('.field-error'), (e) => e.textContent?.trim());
  const banner = () => el().querySelector('app-error-banner')?.textContent?.trim() ?? null;

  const open = async (url = '/register') => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'register', component: RegisterPage }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, RegisterPage);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  };

  const type = (id: string, value: string) => {
    const input = field(id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
  };
  const submit = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    harness.detectChanges();
    await harness.fixture.whenStable();
  };
  const fill = (email = 'nicole@example.com', password = 'Abc123!x', confirm = password) => {
    type('email', email);
    type('password', password);
    type('confirm', confirm);
  };

  afterEach(() => http.verify());

  it('shows the heading and three fields', async () => {
    await open();
    expect(el().querySelector('h1')?.textContent).toBe('Create your account');
    expect(field('email').type).toBe('email');
    expect(field('password').type).toBe('password');
    expect(field('confirm').type).toBe('password');
  });

  it('a blank submit shows the three messages and sends nothing', async () => {
    await open();
    await submit();
    expect(errors()).toEqual([
      'Email is required.',
      'Password is required.',
      'Confirm your password.',
    ]);
    expect(document.activeElement).toBe(field('email'));
  });

  it('shows "Passwords do not match." and does not send', async () => {
    await open();
    fill('nicole@example.com', 'Abc123!x', 'Abc123!y');
    await submit();
    expect(errors()).toEqual(['Passwords do not match.']);
    expect(document.activeElement).toBe(field('confirm'));
  });

  it('checks the confirm field again when the password changes', async () => {
    await open();
    fill('nicole@example.com', 'one', 'two');
    await submit();
    expect(errors()).toEqual(['Passwords do not match.']);

    type('password', 'two');
    expect(errors()).toEqual([]);
  });

  it('does not repeat the password rules in the page: a short password is sent to the server', async () => {
    await open();
    fill('nicole@example.com', 'a');
    await submit();
    expect(errors()).toEqual([]);
    http.expectOne(registerUrl).flush(null);
    http.expectOne(loginUrl).flush(tokens);
  });

  it('creates the account without the confirm field, signs in, then opens the course list', async () => {
    await open();
    fill('  nicole@example.com ', 'Abc123!x');
    await submit();

    const created = http.expectOne(registerUrl);
    expect(created.request.body).toEqual({ email: 'nicole@example.com', password: 'Abc123!x' });
    created.flush(null);

    const signedIn = http.expectOne(loginUrl);
    expect(signedIn.request.body).toEqual({ email: 'nicole@example.com', password: 'Abc123!x' });
    signedIn.flush(tokens);
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('goes to a safe returnUrl after registering', async () => {
    await open('/register?returnUrl=%2Fcourses%2F9');
    fill();
    await submit();
    http.expectOne(registerUrl).flush(null);
    http.expectOne(loginUrl).flush(tokens);
    expect(navigate).toHaveBeenCalledWith('/courses/9');
  });

  it('an email that is already registered is shown under the email field, and clears when edited', async () => {
    await open();
    fill();
    await submit();
    http
      .expectOne(registerUrl)
      .flush(
        validation({ DuplicateUserName: ["Username 'nicole@example.com' is already taken."] }),
        bad,
      );
    harness.detectChanges();

    expect(errors()).toEqual(['That email is already registered.']);
    expect(banner()).toBeNull();
    expect(field('email').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field('email'));

    type('email', 'other@example.com');
    expect(errors()).toEqual([]);
  });

  it("the server's password rules are shown under the password field", async () => {
    await open();
    fill('nicole@example.com', 'abc');
    await submit();
    http.expectOne(registerUrl).flush(
      validation({
        PasswordTooShort: ['Passwords must be at least 6 characters.'],
        PasswordRequiresDigit: ["Passwords must have at least one digit ('0'-'9')."],
      }),
      bad,
    );
    harness.detectChanges();

    expect(errors()).toHaveLength(1);
    expect(errors()[0]).toContain('Passwords must be at least 6 characters.');
    expect(errors()[0]).toContain('at least one digit');
    expect(banner()).toBeNull();
  });

  it('an invalid email from the server goes under the email field', async () => {
    await open();
    fill('a@b', 'Abc123!x');
    await submit();
    http
      .expectOne(registerUrl)
      .flush(validation({ InvalidEmail: ["Email 'a@b' is invalid."] }), bad);
    harness.detectChanges();
    expect(errors()).toEqual(['Enter a valid email address.']);
  });

  it('anything else goes in the banner, with the button usable again', async () => {
    await open();
    fill();
    await submit();
    http.expectOne(registerUrl).error(new ProgressEvent('error'));
    harness.detectChanges();

    expect(banner()).toContain('Cannot reach the server. Is the API running?');
    expect(errors()).toEqual([]);
    expect(el().querySelector<HTMLButtonElement>('button.submit')!.disabled).toBe(false);
  });

  it('disables the button while working and ignores a second submit', async () => {
    await open();
    fill();
    await submit();
    harness.detectChanges();
    const button = el().querySelector<HTMLButtonElement>('button.submit')!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Creating account…');

    await submit();
    http.expectOne(registerUrl).flush(null);
    http.expectOne(loginUrl).flush(tokens);
  });

  it('if the account is created but signing in fails, it says so and offers Go to sign in', async () => {
    await open();
    fill();
    await submit();
    http.expectOne(registerUrl).flush(null);
    http.expectOne(loginUrl).flush(null, { status: 500, statusText: 'Server Error' });
    harness.detectChanges();

    expect(banner()).toContain('Your account was created, but signing in failed.');
    expect(el().querySelector('button.submit')).toBeNull();
    const link = el().querySelector<HTMLAnchorElement>('a.submit')!;
    expect(link.textContent).toContain('Go to sign in');
    expect(link.getAttribute('href')).toBe('/login');

    await submit(); // Enter in a field must not register the same account again
  });

  it('the link to Sign in keeps the returnUrl', async () => {
    await open('/register?returnUrl=%2Fcourses%2F7');
    const link = el().querySelector<HTMLAnchorElement>('.switch a')!;
    expect(link.getAttribute('href')).toBe('/login?returnUrl=%2Fcourses%2F7');
  });
});
