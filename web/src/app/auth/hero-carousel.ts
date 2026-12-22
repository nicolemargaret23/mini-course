import { Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';

/** Milliseconds each slide stays before the next one slides in. */
export const SLIDE_MS = 3000;

const SLIDES = [
  'Every course, in one place.',
  'Topics, posts and files, together.',
  'Private to you, ready when you are.',
];

/**
 * The left side of the sign-in and register pages: three drawings of books among bath tiles (public/hero), each with a
 * short line. It moves on every 3 seconds, but stops while the pointer is over it or focus is inside it, and does not
 * move at all when the visitor asked for reduced motion. The dots are buttons.
 */
@Component({
  selector: 'app-hero-carousel',
  templateUrl: './hero-carousel.html',
  styleUrl: './hero-carousel.scss',
  host: {
    '(mouseenter)': 'hovered.set(true)',
    '(mouseleave)': 'hovered.set(false)',
    '(focusin)': 'focused.set(true)',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class HeroCarousel {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly slides = SLIDES;
  protected readonly index = signal(0);
  /** The slide on its way out, so it can slide away while the new one comes in. */
  protected readonly previous = signal<number | null>(null);
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly reducedMotion = prefersReducedMotion();

  protected readonly paused = computed(() => this.hovered() || this.focused());
  /** Screen readers hear a slide change only when it was not the timer that made it. */
  protected readonly rotating = computed(() => !this.reducedMotion && !this.paused());

  constructor() {
    if (this.reducedMotion) return;
    const timer = setInterval(() => {
      if (!this.paused()) this.go((this.index() + 1) % SLIDES.length);
    }, SLIDE_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected go(i: number): void {
    if (i === this.index()) return;
    this.previous.set(this.index());
    this.index.set(i);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!this.host.nativeElement.contains(event.relatedTarget as Node | null)) {
      this.focused.set(false);
    }
  }
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
