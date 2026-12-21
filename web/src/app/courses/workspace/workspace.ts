import { Component, computed, effect, ElementRef, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { PostsTab } from './posts-tab';

type Tab = 'posts' | 'files';

/** The course workspace under the course card: Posts and Files tabs, kept in the URL hash. */
@Component({
  selector: 'app-workspace',
  imports: [PostsTab],
  template: `
    <div class="tabs" role="tablist" aria-label="Course workspace">
      @for (t of tabs; track t.id) {
        <button
          type="button"
          role="tab"
          class="tab"
          [id]="'tab-' + t.id"
          [attr.aria-controls]="'panel-' + t.id"
          [attr.aria-selected]="tab() === t.id"
          [attr.tabindex]="tab() === t.id ? 0 : -1"
          (click)="select(t.id)"
          (keydown)="onKeydown($event, $index)"
        >
          {{ t.label }}
        </button>
      }
    </div>

    <!-- Both panels stay in the page, so a half-written post or a running upload survives a tab switch. -->
    <div role="tabpanel" id="panel-posts" aria-labelledby="tab-posts" [hidden]="tab() !== 'posts'">
      <app-posts-tab [courseId]="courseId()" />
    </div>
    <div role="tabpanel" id="panel-files" aria-labelledby="tab-files" [hidden]="tab() !== 'files'">
      <p class="placeholder" tabindex="0">The Files tab is not built yet.</p>
    </div>
  `,
  styleUrl: './workspace.scss',
})
export class Workspace {
  readonly courseId = input.required<number>();

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly tabs: readonly { id: Tab; label: string }[] = [
    { id: 'posts', label: 'Posts' },
    { id: 'files', label: 'Files' },
  ];

  private readonly fragment = toSignal(this.route.fragment, {
    initialValue: this.route.snapshot.fragment,
  });
  protected readonly tab = computed<Tab>(() => (this.fragment() === 'files' ? 'files' : 'posts'));

  constructor() {
    // A video must not keep playing in a hidden panel.
    effect(() => {
      if (this.tab() === 'posts') return;
      this.host.nativeElement.querySelectorAll('video').forEach((video) => {
        if (!video.paused) video.pause();
      });
    });
  }

  protected select(tab: Tab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      fragment: tab,
      queryParamsHandling: 'preserve',
      replaceUrl: true,
    });
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    const last = this.tabs.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = index === last ? 0 : index + 1;
        break;
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    const { id } = this.tabs[next];
    this.host.nativeElement.querySelector<HTMLElement>(`#tab-${id}`)?.focus();
    this.select(id);
  }
}
