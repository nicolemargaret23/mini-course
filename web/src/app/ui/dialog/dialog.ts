import { Component, effect, ElementRef, model, input, viewChild } from '@angular/core';

let nextId = 0;

/**
 * Modal dialog on the native <dialog> element: focus trap, Esc to close and
 * focus return come from the browser. Put buttons in the footer with the
 * `dialogAction` attribute: `<button appButton dialogAction>`.
 */
@Component({
  selector: 'app-dialog',
  template: `
    <dialog
      #dialog
      class="dialog"
      [attr.aria-labelledby]="titleId"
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

  /** A click on the backdrop lands on the <dialog> itself, not on the panel. */
  protected onClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.open.set(false);
  }
}
