import { Component, computed, input } from '@angular/core';

const INK = '#7b4b6e';
const art: Record<string, string> = {
  cupcake: '<path d="M16 34h32l-5 18H21z" fill="#e8c872"/><path d="M14 36c-4-9 5-13 9-11 0-12 18-12 18 0 4-2 13 2 9 11z" fill="#f2b8c6"/><circle cx="32" cy="14" r="5" fill="#b3261e"/>',
  icecream: '<path d="M22 32h20L32 56z" fill="#d9a86c"/><circle cx="32" cy="24" r="13" fill="#f2b8c6"/>',
  unicorn: '<path d="M32 6l6 18H26z" fill="#e8c872"/><circle cx="32" cy="36" r="17" fill="#fff"/><path d="M15 36c0-14 14-18 20-12-10 0-14 8-13 20z" fill="#b9a3d6"/><circle cx="38" cy="36" r="2.5" fill="#3b2a2a"/>',
  strawberry: '<path d="M32 54C16 44 10 22 32 20s16 24 0 34z" fill="#e2647a"/><path d="M20 20l12 4 12-4-6-3-6-7-6 7z" fill="#7fa878"/>',
  books: '<rect x="12" y="40" width="40" height="11" rx="3" fill="#7b4b6e"/><rect x="16" y="28" width="34" height="11" rx="3" fill="#b9a3d6"/><rect x="14" y="16" width="32" height="11" rx="3" fill="#f2b8c6"/>',
  star: '<path d="M32 8l7 15 17 2-12 12 3 17-15-9-15 9 3-17L8 25l17-2z" fill="#e8c872"/>',
  ribbon: '<path d="M32 30L12 18v24zm0 0l20-12v24zM28 34l-8 20 12-8 12 8-8-20z" fill="#e58aa8"/><circle cx="32" cy="30" r="6" fill="#7b4b6e"/>',
  cloud: '<path d="M18 46a11 11 0 010-22 15 15 0 0128 2 10 10 0 010 20z" fill="#fff"/>',
};

export const PRESETS = Object.keys(art);

@Component({
  selector: 'app-avatar',
  template: `<img [src]="src()" alt="" />`,
  styles: `
    :host { display: block; width: var(--avatar-size, 3rem); aspect-ratio: 1; flex: none; }
    img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid var(--color-surface); }
  `,
})
export class Avatar {
  readonly preset = input<string | null>(null);
  readonly photo = input<string | null>(null);

  protected readonly src = computed(
    () =>
      this.photo() ??
      'data:image/svg+xml,' +
        encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"><rect width="64" height="64" fill="#e6dcf2" stroke="none"/>${art[this.preset() ?? 'star'] ?? art['star']}</svg>`,
        ),
  );
}
