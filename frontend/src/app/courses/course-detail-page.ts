import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Button } from '../ui/button/button';
import { CourseBanner } from '../ui/course-card/course-banner';
import { Dialog } from '../ui/dialog/dialog';
import { ErrorBanner } from '../ui/error-banner/error-banner';
import { LoadingState } from '../ui/loading-state/loading-state';
import { ToastService } from '../ui/toast/toast.service';
import { toApiError } from './api-error';
import { bannerImageSrc } from './banner.utils';
import { Course } from './course.model';
import { CourseService } from './course.service';
import { Workspace } from './workspace/workspace';

/** Ids are SQL Server int, so anything bigger can never exist. */
const MAX_ID = 2_147_483_647;

/** One course in full, at /courses/:id. */
@Component({
  selector: 'app-course-detail-page',
  imports: [Button, CourseBanner, Dialog, ErrorBanner, LoadingState, RouterLink, Workspace],
  templateUrl: './course-detail-page.html',
  styleUrl: './course-detail-page.scss',
  host: { '(document:click)': 'onDocumentClick($event)' },
})
export class CourseDetailPage {
  private readonly service = inject(CourseService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** A route like /courses/abc is treated as "not found" without calling the API. */
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly course = signal<Course | null>(null);
  protected readonly loading = signal(true);
  protected readonly problem = signal<{ message: string; retryable: boolean } | null>(null);

  protected readonly menuOpen = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly confirmOpen = signal(false);
  protected readonly deleting = signal(false);

  /** Same rule as the list cards: the id picks one of the four tinted bands. */
  protected readonly tone = computed(() => (((((this.course()?.id ?? 1) - 1) % 4) + 4) % 4) + 1);
  protected readonly bannerImage = computed(() =>
    bannerImageSrc(this.course()?.bannerImageUrl ?? null),
  );
  protected readonly initial = computed(() => this.course()?.title.trim().charAt(0).toUpperCase());

  constructor() {
    this.load();
  }

  protected load(): void {
    if (!Number.isInteger(this.id) || this.id < 1 || this.id > MAX_ID) {
      this.loading.set(false);
      this.problem.set({
        message: toApiError(new HttpErrorResponse({ status: 404 })).message,
        retryable: false,
      });
      return;
    }
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .get(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (course) => {
          this.course.set(course);
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          const { message } = toApiError(err);
          this.loading.set(false);
          // The banner carries this failure, so no toast as well.
          this.problem.set({ message, retryable: err.status !== 404 });
        },
      });
  }

  protected onDocumentClick(event: Event): void {
    const menu = this.host.nativeElement.querySelector('.menu');
    if (!menu?.contains(event.target as Node)) this.menuOpen.set(false);
  }

  /** Tabbing out of the menu closes it. */
  protected onMenuFocusOut(event: FocusEvent, menu: HTMLElement): void {
    const next = event.relatedTarget as Node | null;
    if (next && !menu.contains(next)) this.menuOpen.set(false);
  }

  protected cancelDelete(): void {
    if (!this.deleting()) this.confirmOpen.set(false);
  }

  protected confirmDelete(): void {
    if (this.deleting()) return;
    this.deleting.set(true);
    this.service
      .delete(this.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false)),
      )
      .subscribe({
        next: () => {
          this.toasts.show('Course deleted');
          this.leave();
        },
        error: (err: HttpErrorResponse) => {
          const { message } = toApiError(err);
          this.toasts.show(message, 'error');
          if (err.status === 404) {
            this.leave(); // Already gone on the server, so there is nothing left to show.
          } else {
            this.confirmOpen.set(false);
          }
        },
      });
  }

  private leave(): void {
    this.confirmOpen.set(false);
    void this.router.navigateByUrl('/');
  }
}
