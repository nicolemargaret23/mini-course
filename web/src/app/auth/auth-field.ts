import { Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/**
 * One outlined field for the sign-in and register forms: the real label sits on the border, the error goes
 * underneath. `type="password"` adds a Show/Hide button (aria-pressed, fixed label "Show password").
 */
@Component({
  selector: 'app-auth-field',
  imports: [ReactiveFormsModule],
  templateUrl: './auth-field.html',
  styleUrl: './auth-field.scss',
})
export class AuthField {
  readonly label = input.required<string>();
  readonly fieldId = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly autocomplete = input<string>('off');
  /** The message to show, or null. The page decides when (touched or submitted). */
  readonly error = input<string | null>(null);

  protected readonly shown = signal(false);
}
