import { Service, signal } from '@angular/core';

export type ToastKind = 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

/** Small popup messages: `toasts.show('Course added')`. Shown by <app-toasts> in the shell. */
@Service()
export class ToastService {
  private nextId = 0;
  private readonly list = signal<Toast[]>([]);

  readonly toasts = this.list.asReadonly();

  show(message: string, kind: ToastKind = 'success', durationMs = 4500): void {
    const id = this.nextId++;
    this.list.update((all) => [...all, { id, message, kind }]);
    setTimeout(() => this.dismiss(id), durationMs);
  }

  dismiss(id: number): void {
    this.list.update((all) => all.filter((t) => t.id !== id));
  }
}
