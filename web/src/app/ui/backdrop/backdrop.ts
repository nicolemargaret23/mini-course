import { Component } from '@angular/core';

interface Sparkle {
  x: string;
  y: string;
  size: string;
  delay: string;
  tone: 1 | 2 | 3;
}

/** Decorative page background: candy stripes, drifting clouds, twinkling sparkles. */
@Component({
  selector: 'app-backdrop',
  template: `
    <div class="backdrop" aria-hidden="true">
      <div class="cloud c1"></div>
      <div class="cloud c2"></div>
      <div class="cloud c3"></div>
      @for (s of sparkles; track $index) {
        <svg
          class="sparkle"
          viewBox="0 0 24 24"
          focusable="false"
          [attr.data-tone]="s.tone"
          [style.left]="s.x"
          [style.top]="s.y"
          [style.width]="s.size"
          [style.height]="s.size"
          [style.--delay]="s.delay"
        >
          <path d="M12 1c1 6 5 10 11 11-6 1-10 5-11 11-1-6-5-10-11-11 6-1 10-5 11-11z" />
        </svg>
      }
    </div>
  `,
  styleUrl: './backdrop.scss',
})
export class Backdrop {
  protected readonly sparkles: Sparkle[] = [
    { x: '6%', y: '14%', size: '1.6rem', delay: '0s', tone: 1 },
    { x: '88%', y: '10%', size: '1.2rem', delay: '-1.2s', tone: 2 },
    { x: '18%', y: '46%', size: '1rem', delay: '-2.4s', tone: 3 },
    { x: '94%', y: '38%', size: '1.8rem', delay: '-0.6s', tone: 1 },
    { x: '9%', y: '78%', size: '1.3rem', delay: '-3s', tone: 2 },
    { x: '82%', y: '70%', size: '1.1rem', delay: '-1.8s', tone: 3 },
    { x: '48%', y: '90%', size: '1.5rem', delay: '-2.1s', tone: 1 },
    { x: '60%', y: '6%', size: '0.9rem', delay: '-0.3s', tone: 3 },
    { x: '34%', y: '26%', size: '0.8rem', delay: '-2.7s', tone: 2 },
    { x: '72%', y: '52%', size: '0.9rem', delay: '-1.5s', tone: 1 },
  ];
}
