import { Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-outline';

/**
 * Use on a native element: `<button appButton variant="danger">` or `<a appButton>`.
 * `danger` is the filled confirm button (dialogs). `danger-outline` is the quiet version for rows and cards.
 */
@Component({
  selector: 'button[appButton], a[appButton]',
  template: '<ng-content />',
  styleUrl: './button.scss',
  host: { '[attr.data-variant]': 'variant()' },
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
}
