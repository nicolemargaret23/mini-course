import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `<app-dialog [(open)]="open" heading="Delete this course?"><p>Body</p></app-dialog>`,
})
class Host {
  readonly open = signal(false);
}

describe('Dialog', () => {
  // jsdom has no <dialog> methods, so stub them where missing.
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype;
    proto.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  it('opens and closes with the open model', async () => {
    const fixture = TestBed.createComponent(Host);
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
    await fixture.whenStable();
    expect(dialog.open).toBe(false);

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    expect(dialog.open).toBe(true);

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();
    expect(dialog.open).toBe(false);
  });

  it('closes when the backdrop is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    dialog.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('is labelled by its heading', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const labelId = el.querySelector('dialog')!.getAttribute('aria-labelledby')!;
    expect(el.querySelector(`#${labelId}`)?.textContent).toContain('Delete this course?');
  });
});
