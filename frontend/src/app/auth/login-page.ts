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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { toApiError } from '../courses/api-error';
import { Button } from '../ui/button/button';
import { ErrorBanner } from '../ui/error-banner/error-banner';
import { AuthField } from './auth-field';
import { AuthService } from './auth.service';
import { emailFormat, firstMessage } from './auth.validators';
import { safeReturnUrl } from './return-url';

const MESSAGES = {
  email: { required: 'Email is required.', email: 'Enter a valid email address.' },
  password: { required: 'Password is required.' },
};

/** /login. Wrong email or password and network problems show in a banner, not under a field, so the page never hints which one was wrong. */
@Component({
  selector: 'app-login-page',
  imports: [AuthField, Button, ErrorBanner, ReactiveFormsModule, RouterLink],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage {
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
  });

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly problem = signal<string | null>(null);

  // Forms are not signals, so this re-runs the messages below on any change or blur.
  private readonly formEvents = toSignal(this.form.events.pipe(startWith(null)));

  protected readonly emailError = computed(() => this.errorFor('email'));
  protected readonly passwordError = computed(() => this.errorFor('password'));

  protected submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    this.problem.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.focusFirstInvalid();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.saving.set(true);
    this.auth.login(email.trim(), password).subscribe({
      next: () => void this.router.navigateByUrl(this.returnUrl),
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.problem.set(toApiError(err).message);
      },
    });
  }

  private errorFor(name: 'email' | 'password'): string | null {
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
