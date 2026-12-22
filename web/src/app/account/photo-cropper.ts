import { Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Button } from '../ui/button/button';

const BOX = 240;
const OUT = 256;

/** Drag (or arrow keys) and zoom inside a circle, then hand back a square PNG. */
@Component({
  selector: 'app-photo-cropper',
  imports: [Button],
  template: `
    <label for="photo">Upload a photo (PNG, JPEG or WebP, up to 2 MB)</label>
    <input #picker id="photo" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick(picker)" />
    @if (error()) {
      <p class="field-error" role="alert">{{ error() }}</p>
    }
    @if (url(); as u) {
      <div class="frame" tabindex="0" role="group" aria-label="Photo position. Drag or use the arrow keys."
        (pointerdown)="down($event)" (pointermove)="drag($event)" (keydown)="key($event)">
        <img #img [src]="u" alt="Crop preview" draggable="false" (load)="loaded()"
          [style.width.px]="size().w" [style.height.px]="size().h"
          [style.transform]="'translate(' + at().x + 'px,' + at().y + 'px)'" />
      </div>
      <label for="zoom">Zoom</label>
      <input #range id="zoom" type="range" min="1" max="3" step="0.05" [value]="zoom()" (input)="setZoom(+range.value)" />
      <button appButton type="button" [disabled]="busy()" (click)="use()">Use photo</button>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); justify-items: start; }
    .frame { width: 240px; height: 240px; overflow: hidden; border-radius: 50%; cursor: grab; touch-action: none; }
    img { display: block; max-width: none; }
  `,
})
export class PhotoCropper {
  readonly busy = input(false);
  readonly cropped = output<Blob>();

  private readonly img = viewChild<ElementRef<HTMLImageElement>>('img');
  protected readonly url = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly zoom = signal(1);
  private readonly natural = signal({ w: BOX, h: BOX });
  private readonly pos = signal({ x: 0, y: 0 });
  protected readonly size = computed(() => {
    const { w, h } = this.natural();
    const scale = (BOX / Math.min(w, h)) * this.zoom();
    return { w: w * scale, h: h * scale };
  });
  protected readonly at = computed(() => ({
    x: Math.min(0, Math.max(BOX - this.size().w, this.pos().x)),
    y: Math.min(0, Math.max(BOX - this.size().h, this.pos().y)),
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) return;
    this.clear();
    const bad = !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
      ? 'Use a PNG, JPEG or WebP image.'
      : file.size > 2 * 1024 * 1024 ? 'Photo must be 2 MB or smaller.' : '';
    this.error.set(bad);
    if (!bad) this.url.set(URL.createObjectURL(file));
  }

  protected loaded(): void {
    const el = this.img()!.nativeElement;
    this.natural.set({ w: el.naturalWidth, h: el.naturalHeight });
    this.zoom.set(1);
    this.pos.set({ x: (BOX - this.size().w) / 2, y: (BOX - this.size().h) / 2 });
  }

  protected setZoom(value: number): void {
    this.zoom.set(value);
  }

  protected down(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected drag(e: PointerEvent): void {
    if (e.buttons) this.move(e.movementX, e.movementY);
  }

  protected key(e: KeyboardEvent): void {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8],
    };
    if (!step[e.key]) return;
    e.preventDefault();
    this.move(...step[e.key]);
  }

  protected use(): void {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = OUT;
    const k = OUT / BOX;
    const { x, y } = this.at();
    const { w, h } = this.size();
    canvas.getContext('2d')!.drawImage(this.img()!.nativeElement, x * k, y * k, w * k, h * k);
    canvas.toBlob((blob) => blob && this.cropped.emit(blob), 'image/png');
  }

  private move(dx: number, dy: number): void {
    const { x, y } = this.at();
    this.pos.set({ x: x + dx, y: y + dy });
  }

  private clear(): void {
    const u = this.url();
    if (u) URL.revokeObjectURL(u);
    this.url.set(null);
  }
}
