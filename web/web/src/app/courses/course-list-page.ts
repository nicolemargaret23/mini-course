import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  AnimationCallbackEvent,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Button } from '../ui/button/button';
import { CourseCard } from '../ui/course-card/course-card';
import { Dialog } from '../ui/dialog/dialog';
import { EmptyState } from '../ui/empty-state/empty-state';
import { ErrorBanner } from '../ui/error-banner/error-banner';
import { LoadingState } from '../ui/loading-state/loading-state';
import { ToastService } from '../ui/toast/toast.service';
import { toApiError } from './api-error';
import { bannerImageSrc } from './banner.utils';
import { filterCourses, SortKey, sortCourses } from './course-list.utils';
import { Course } from './course.model';
import { CourseService } from './course.service';

@Component({
  selector: 'app-course-list-page',
  imports: [Button, CourseCard, Dialog, EmptyState, ErrorBanner, LoadingState, RouterLink],
  templateUrl: './course-list-page.html',
  styleUrl: './course-list-page.scss',
})
export class CourseListPage {
  private readonly service = inject(CourseService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  protected readonly imageSrc = bannerImageSrc;
  protected readonly courses = signal<Course[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly sort = signal<SortKey>('newest');

  /** The course the confirm dialog is about. Kept after closing so the heading does not flicker. */
  protected readonly target = signal<Course | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly deleting = signal(false);
  protected readonly confirmHeading = computed(() => `Delete ${this.target()?.title ?? ''}?`);

  /** Ids just deleted. Read once by onLeave so only a delete plays the exit animation, not a search. */
  private readonly justDeleted = new Set<number>();
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly visible = computed(() =>
    sortCourses(filterCourses(this.courses(), this.search()), this.sort()),
  );
  protected readonly searching = computed(() => this.search().trim() !== '');
  protected readonly countText = computed(() => {
    const total = this.courses().length;
    return `Showing ${this.visible().length} of ${total} ${total === 1 ? 'course' : 'courses'}`;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (courses) => {
          this.courses.set(courses);
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          const { message } = toApiError(err);
          this.error.set(message);
          this.loading.set(false);
          // The error banner (with Retry) is the feedback here. No toast, so it is not shown twice.
        },
      });
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected onSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortKey);
  }

  protected clearSearch(): void {
    this.search.set('');
  }

  protected edit(course: Course): void {
    void this.router.navigate(['/courses', course.id, 'edit']);
  }

  protected askDelete(course: Course): void {
    this.target.set(course);
    this.confirmOpen.set(true);
  }

  protected cancelDelete(): void {
    if (!this.deleting()) this.confirmOpen.set(false);
  }

  protected confirmDelete(): void {
    const course = this.target();
    if (!course || this.deleting()) return;

    this.deleting.set(true);
    this.service
      .delete(course.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false)),
      )
      .subscribe({
        next: () => {
          this.toasts.show('Course deleted');
          this.removeFromList(course.id);
        },
        error: (err: HttpErrorResponse) => {
          const { message } = toApiError(err);
          this.toasts.show(message, 'error');
          if (err.status === 404) {
            // Already gone on the server, so the card should not stay.
            this.removeFromList(course.id);
          } else {
            // The card stays. Closing the dialog hands focus back to its Delete button.
            this.confirmOpen.set(false);
          }
        },
      });
  }

  private removeFromList(id: number): void {
    this.confirmOpen.set(false);
    this.justDeleted.add(id);
    this.courses.update((all) => all.filter((c) => c.id !== id));
    // The Delete button that had focus is leaving, so park focus on the page heading.
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Exit animation for a deleted card. Any other removal (a search, a reload) just disappears. */
  protected onLeave(event: AnimationCallbackEvent, id: number): void {
    const el = event.target;
    if (!this.justDeleted.delete(id) || typeof el.getAnimations !== 'function') {
      event.animationComplete();
      return;
    }
    el.classList.add('card-leave');
    // Reading getAnimations() applies the new class, so this waits for the real animation length.
    void Promise.allSettled(el.getAnimations().map((a) => a.finished)).then(() =>
      event.animationComplete(),
    );
  }
}
