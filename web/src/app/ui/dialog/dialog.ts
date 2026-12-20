import { Component, effect, ElementRef, input, model, viewChild } from '@angular/core';

let nextId = 0;

/**
 * Modal dialog on the native <dialog> element: focus trap, Esc to close and
 * focus return come from the browser. Put buttons in the footer with the
 * `dialogAction` attribute: `<button appButton dialogAction>`.
 * Set `[dismissible]="false"` while a request runs so Esc and the backdrop do nothing.
 */
@Component({
  selector: 'app-dialog',
  template: `
    <dialog
      #dialog
      class="dialog"
      [attr.aria-labelledby]="titleId"
      (cancel)="onCancel($event)"
      (close)="open.set(false)"
      (click)="onClick($event)"
    >
      <div class="panel">
        <h2 class="heading" [id]="titleId">{{ heading() }}</h2>
        <div class="content"><ng-content /></div>
        <div class="actions"><ng-content select="[dialogAction]" /></div>
      </div>
    </dialog>
  `,
  styleUrl: './dialog.scss',
})
export class Dialog {
  readonly open = model(false);
  readonly heading = input.required<string>();
  readonly dismissible = input(true);

  protected readonly titleId = `app-dialog-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open()) {
        if (!el.open) el.showModal();
      } else if (el.open) {
        el.close();
      }
    });
  }

  protected onCancel(event: Event): void {
    if (!this.dismissible()) event.preventDefault();
  }

  /** A click on the backdrop lands on the <dialog> itself, not on the panel. */
  protected onClick(event: MouseEvent): void {
    if (this.dismissible() && event.target === this.dialog().nativeElement) this.open.set(false);
  }
}
