import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '../button/button';

@Component({
  selector: 'app-course-card',
  imports: [Button, RouterLink],
  template: `
    <article class="card">
      <div class="band" [attr.data-tone]="toneNumber()">
        <span class="badge" aria-hidden="true">{{ initial() }}</span>
      </div>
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
  /** When set, the title becomes a link and the whole card is clickable (stretched link). */
  readonly link = input<string | readonly (string | number)[] | null>(null);

  readonly edit = output<void>();
  readonly delete = output<void>();

  protected readonly initial = computed(() => this.title().trim().charAt(0).toUpperCase());
  protected readonly toneNumber = computed(() => ((((this.tone() - 1) % 4) + 4) % 4) + 1);
}
