import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts" role="status" aria-live="polite">
      @for (t of service.toasts(); track t.id) {
        <div class="toast" [attr.data-kind]="t.kind">
          <svg class="star" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 1c1 6 5 10 11 11-6 1-10 5-11 11-1-6-5-10-11-11 6-1 10-5 11-11z" />
          </svg>
          <p class="message">{{ t.message }}</p>
          <button
            type="button"
            class="close"
            aria-label="Dismiss message"
            (click)="service.dismiss(t.id)"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
  styleUrl: './toasts.scss',
})
export class Toasts {
  protected readonly service = inject(ToastService);
}
