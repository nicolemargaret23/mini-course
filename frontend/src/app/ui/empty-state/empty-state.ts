import { Component, input } from '@angular/core';

/** Put an action button inside the tags: `<app-empty-state ...><button appButton>Add</button></app-empty-state>`. */
@Component({
  selector: 'app-empty-state',
  template: `
    <div class="empty">
      <svg class="icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <circle class="disc" cx="32" cy="32" r="30" />
        <path class="page" d="M14 20h14c2.5 0 4 1.2 4 3.5V46c0-2.3-1.5-3.5-4-3.5H14z" />
        <path class="page" d="M50 20H36c-2.5 0-4 1.2-4 3.5V46c0-2.3 1.5-3.5 4-3.5h14z" />
        <circle class="dot" cx="47" cy="15" r="4" />
      </svg>
      <h2 class="heading">{{ heading() }}</h2>
      <p class="message">{{ message() }}</p>
      <div class="action"><ng-content /></div>
    </div>
  `,
  styleUrl: './empty-state.scss',
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly message = input('');
}
