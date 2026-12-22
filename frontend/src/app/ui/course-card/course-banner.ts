import { Component, computed, input, linkedSignal } from '@angular/core';

const COLORS: readonly string[] = ['lilac', 'blush', 'sage', 'sand', 'sky', 'butter'];

/**
 * The coloured band at the top of a course card or detail page.
 * Shows the photo if there is one, else the chosen colour, else the default tone.
 * The photo is decoration (empty alt); the title carries the meaning.
 * Put the badge inside it: it is projected on top and is not clipped.
 */
@Component({
  selector: 'app-course-banner',
  template: `
    <div class="media" [attr.data-color]="colorName()" [attr.data-tone]="toneNumber()">
      @if (showImage(); as source) {
        <img [src]="source" alt="" loading="lazy" decoding="async" (error)="failed.set(true)" />
      }
    </div>
    <ng-content />
  `,
  styleUrl: './course-banner.scss',
})
export class CourseBanner {
  /** Ready-to-use image source (an API url with its origin, or a blob: preview). Null means no photo. */
  readonly src = input<string | null>(null);
  /** One of lilac, blush, sage, sand, sky, butter. Anything else is ignored. */
  readonly color = input<string | null>(null);
  /** 1 to 4: the default tint when there is no photo and no colour. */
  readonly tone = input(1);

  /** A photo that cannot load falls back to the colour instead of leaving a hole. */
  protected readonly failed = linkedSignal<string | null, boolean>({
    source: this.src,
    computation: () => false,
  });

  protected readonly showImage = computed(() => (this.failed() ? null : this.src()));
  protected readonly colorName = computed(() => {
    const color = this.color();
    return color !== null && COLORS.includes(color) ? color : null;
  });
  protected readonly toneNumber = computed(() => ((((this.tone() - 1) % 4) + 4) % 4) + 1);
}
