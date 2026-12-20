import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '../button/button';
import { CourseBanner } from './course-banner';

@Component({
  selector: 'app-course-card',
  imports: [Button, CourseBanner, RouterLink],
  template: `
    <article class="card">
      <app-course-banner
        class="band"
        [src]="bannerImage()"
        [color]="bannerColor()"
        [tone]="toneNumber()"
      >
        <span class="badge" aria-hidden="true">{{ initial() }}</span>
      </app-course-banner>
      <div class="body">
        <h3 class="title">
          @if (link(); as target) {
            <a class="title-link" [routerLink]="target">{{ title() }}</a>
          } @else {
            {{ title() }}
          }
        </h3>
        @if (description()) {
          <p class="description">{{ description() }}</p>
        } @else {
          <p class="description none">No description</p>
        }
      </div>
      <div class="actions">
        <button
          appButton
          variant="secondary"
          type="button"
          [attr.aria-label]="'Edit ' + title()"
          (click)="edit.emit()"
        >
          Edit
        </button>
        <button
          appButton
          variant="danger-outline"
          type="button"
          [attr.aria-label]="'Delete ' + title()"
          (click)="delete.emit()"
        >
          Delete
        </button>
      </div>
    </article>
  `,
  styleUrl: './course-card.scss',
})
export class CourseCard {
  readonly title = input.required<string>();
  readonly description = input<string | null | undefined>(null);
  /** 1 to 4: picks one of the four tinted bands. */
  readonly tone = input(1);
  /** Banner colour name (lilac, blush, sage, sand, sky, butter), or null. */
  readonly bannerColor = input<string | null>(null);
  /** Banner photo, ready to use as an image source, or null. Wins over the colour. */
  readonly bannerImage = input<string | null>(null);
  /** When set, the title becomes a link and the whole card is clickable (stretched link). */
  readonly link = input<string | readonly (string | number)[] | null>(null);

  readonly edit = output<void>();
  readonly delete = output<void>();

  protected readonly initial = computed(() => this.title().trim().charAt(0).toUpperCase());
  protected readonly toneNumber = computed(() => ((((this.tone() - 1) % 4) + 4) % 4) + 1);
}
