import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Button } from '../ui/button/button';
import { CourseCard } from '../ui/course-card/course-card';
import { EmptyState } from '../ui/empty-state/empty-state';
import { ErrorBanner } from '../ui/error-banner/error-banner';
import { LoadingState } from '../ui/loading-state/loading-state';
import { ToastService } from '../ui/toast/toast.service';
import { toApiError } from './api-error';
import { filterCourses, SortKey, sortCourses } from './course-list.utils';
import { Course } from './course.model';
import { CourseService } from './course.service';

@Component({
  selector: 'app-course-list-page',
  imports: [Button, CourseCard, EmptyState, ErrorBanner, LoadingState, RouterLink],
  templateUrl: './course-list-page.html',
  styleUrl: './course-list-page.scss',
})
export class CourseListPage {
  private readonly service = inject(CourseService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly courses = signal<Course[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly sort = signal<SortKey>('newest');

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
          this.toasts.show(message, 'error');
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
}
