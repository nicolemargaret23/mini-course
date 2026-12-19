import { Component, input, output } from '@angular/core';
import { Button } from '../button/button';

@Component({
  selector: 'app-error-banner',
  imports: [Button],
  template: `
    <div class="banner" role="alert">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 7v6M12 16.5v.5" />
      </svg>
      <p class="message">{{ message() }}</p>
      @if (retryable()) {
        <button appButton variant="secondary" type="button" (click)="retry.emit()">Retry</button>
      }
    </div>
  `,
  styleUrl: './error-banner.scss',
})
export class ErrorBanner {
  readonly message = input.required<string>();
  readonly retryable = input(false);
  readonly retry = output<void>();
}
