import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { toApiError } from '../courses/api-error';
import { Button } from '../ui/button/button';
import { ErrorBanner } from '../ui/error-banner/error-banner';
import { AuthField } from './auth-field';
import { AuthService } from './auth.service';
import { emailFormat, firstMessage, matchesControl } from './auth.validators';
import { safeReturnUrl } from './return-url';

type ServerField = 'email' | 'password';

const MESSAGES = {
  email: { required: 'Email is required.', email: 'Enter a valid email address.' },
  password: { required: 'Password is required.' },
  confirm: { required: 'Confirm your password.', mismatch: 'Passwords do not match.' },
};

/**
 * /register. The password rules are not repeated here: the API (Identity) checks them and its message is shown under
 * the password field. After the account is created the page signs in with the same details and opens the course list.
 */
@Component({
  selector: 'app-register-page',
  imports: [AuthField, Button, ErrorBanner, ReactiveFormsModule, RouterLink],
  templateUrl: './register-page.html',
  styleUrl: './register-page.scss',
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly returnUrl = safeReturnUrl(
    inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'),
  );

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, emailFormat],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    confirm: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, matchesControl('password')],
    }),
  });

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly problem = signal<string | null>(null);
  /** The account exists but signing in right after failed: the form is replaced by a Go to sign in button. */
  protected readonly created = signal(false);
  protected readonly serverErrors = signal<Partial<Record<ServerField, string>>>({});

  private readonly formEvents = toSignal(this.form.events.pipe(startWith(null)));

  protected readonly emailError = computed(
    () => this.serverErrors().email ?? this.errorFor('email'),
  );
  protected readonly passwordError = computed(
    () => this.serverErrors().password ?? this.errorFor('password'),
  );
  protected readonly confirmError = computed(() => this.errorFor('confirm'));

  constructor() {
    // A server message goes away as soon as the person edits that field.
    for (const name of ['email', 'password'] as const) {
      this.form.controls[name].valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        if (this.serverErrors()[name]) {
          this.serverErrors.update(({ [name]: _removed, ...rest }) => rest);
        }
      });
    }
    // The confirm field depends on the password field.
    this.form.controls.password.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.confirm.updateValueAndValidity());
  }

  protected submit(): void {
    if (this.saving() || this.created()) return;
    this.submitted.set(true);
    this.problem.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.focusFirstInvalid();
      return;
    }

    const { email, password } = this.form.getRawValue();
    const address = email.trim();
    this.saving.set(true);
    this.auth.register(address, password).subscribe({
      next: () => this.signIn(address, password),
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const { message, fieldErrors } = toApiError(err);
        const server: Partial<Record<ServerField, string>> = {};
        if (fieldErrors['email']) server.email = fieldErrors['email'];
        if (fieldErrors['password']) server.password = fieldErrors['password'];
        if (server.email || server.password) {
          this.serverErrors.set(server);
          this.focusFirstInvalid();
        } else {
          this.problem.set(message);
        }
      },
    });
  }

  private signIn(email: string, password: string): void {
    this.auth.login(email, password).subscribe({
      next: () => void this.router.navigateByUrl(this.returnUrl),
      error: () => {
        this.saving.set(false);
        this.created.set(true);
        this.problem.set('Your account was created, but signing in failed. Go to sign in.');
      },
    });
  }

  private errorFor(name: 'email' | 'password' | 'confirm'): string | null {
    this.formEvents();
    const control = this.form.controls[name];
    return firstMessage(control, control.touched || this.submitted(), MESSAGES[name]);
  }

  private focusFirstInvalid(): void {
    afterNextRender(
      () =>
        this.host.nativeElement.querySelector<HTMLElement>('input[aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }
}
