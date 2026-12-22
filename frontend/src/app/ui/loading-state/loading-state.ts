import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-loading-state',
  template: `
    <div role="status">
      <span class="visually-hidden">{{ label() }}</span>
      <div class="course-grid" aria-hidden="true">
        @for (n of items(); track n) {
          <div class="skeleton">
            <div class="band"></div>
            <div class="line wide"></div>
            <div class="line"></div>
          </div>
        }
      </div>
    </div>
  `,
  styleUrl: './loading-state.scss',
})
export class LoadingState {
  readonly count = input(6);
  readonly label = input('Loading courses…');

  protected readonly items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
