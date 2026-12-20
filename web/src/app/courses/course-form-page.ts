import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { Button } from '../ui/button/button';
import { ErrorBanner } from '../ui/error-banner/error-banner';
import { LoadingState } from '../ui/loading-state/loading-state';
import { ToastService } from '../ui/toast/toast.service';
import { toApiError } from './api-error';
import { trimmedLength } from './course-form.validators';
import { CourseInput } from './course.model';
import { CourseService } from './course.service';

type FieldName = 'title' | 'description';

const MESSAGES: Record<FieldName, Record<string, string>> = {
  title: {
    required: 'Title is required.',
    minlength: 'Title must be at least 3 characters.',
    maxlength: 'Title must be 100 characters or fewer.',
  },
  description: {
    maxlength: 'Description must be 500 characters or fewer.',
  },
};

const DESCRIPTION_MAX = 500;

/** Ids are SQL Server int, so anything bigger can never exist. */
const MAX_ID = 2_147_483_647;

/** One form for /courses/new and /courses/:id/edit. */
@Component({
  selector: 'app-course-form-page',
  imports: [Button, ErrorBanner, LoadingState, ReactiveFormsModule, RouterLink],
  templateUrl: './course-form-page.html',
  styleUrl: './course-form-page.scss',
})
export class CourseFormPage {
  private readonly service = inject(CourseService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** Null when adding. A route like /courses/abc/edit is treated as "not found". */
  private readonly rawId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly editing = this.rawId !== null;
  private readonly id = this.editing ? Number(this.rawId) : null;

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [trimmedLength(3, 100)] }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [trimmedLength(0, DESCRIPTION_MAX)],
    }),
  });

  /** Not editable on this screen yet. Kept as loaded so a full-replace PUT does not clear it. */
  private bannerColor: string | null = null;

  protected readonly loading = signal(this.editing);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly serverErrors = signal<Partial<Record<FieldName, string>>>({});
  protected readonly loadError = signal<{ message: string; retryable: boolean } | null>(null);

  // Forms are not signals, so this re-runs the computed values below on any change or blur.
  private readonly formEvents = toSignal(this.form.events.pipe(startWith(null)));

  protected readonly titleError = computed(() => this.errorFor('title'));
  protected readonly descriptionError = computed(() => this.errorFor('description'));
  protected readonly descriptionCount = computed(() => {
    this.formEvents();
    return this.form.controls.description.value.trim().length;
  });
  protected readonly descriptionMax = DESCRIPTION_MAX;

  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');
  private readonly descriptionInput =
    viewChild<ElementRef<HTMLTextAreaElement>>('descriptionInput');

  constructor() {
    // A server message goes away as soon as the person edits that field.
    for (const name of ['title', 'description'] as const) {
      this.form.controls[name].valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        if (this.serverErrors()[name]) {
          this.serverErrors.update(({ [name]: _removed, ...rest }) => rest);
        }
      });
    }
    this.load();
  }

  protected load(): void {
    if (!this.editing) return;
    if (this.id === null || !Number.isInteger(this.id) || this.id < 1 || this.id > MAX_ID) {
      this.loading.set(false);
      this.loadError.set({
        message: toApiError(new HttpErrorResponse({ status: 404 })).message,
        retryable: false,
      });
      return;
    }
    this.loading.set(true);
    this.loadError.set(null);
    this.service
      .get(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (course) => {
          this.form.setValue({ title: course.title, description: course.description ?? '' });
          this.bannerColor = course.bannerColor;
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          const { message } = toApiError(err);
          this.loading.set(false);
          // The error banner is the feedback here. No toast, so it is not shown twice.
          this.loadError.set({ message, retryable: err.status !== 404 });
        },
      });
  }

  protected save(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    if (this.form.invalid) {
      this.focusFirstProblem();
      return;
    }

    const { title, description } = this.form.getRawValue();
    const input: CourseInput = {
      title: title.trim(),
      description: description.trim() || null,
      bannerColor: this.bannerColor,
    };

    this.saving.set(true);
    if (this.id === null) {
      this.service
        .create(input)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => this.finish('Course added'),
          error: (err: HttpErrorResponse) => this.fail(err),
        });
    } else {
      this.service
        .update(this.id, input)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => this.finish('Changes saved'),
          error: (err: HttpErrorResponse) => this.fail(err),
        });
    }
  }

  // Saving stays true on success so a second click cannot submit while we navigate away.
  private finish(message: string): void {
    this.toasts.show(message);
    void this.router.navigateByUrl('/');
  }

  private fail(err: HttpErrorResponse): void {
    const { message, fieldErrors } = toApiError(err);
    this.saving.set(false);

    if (err.status === 404) {
      // Edited course was deleted in the meantime: the form has nothing left to save to.
      // The banner replaces the form, so no toast for this one.
      this.loadError.set({ message, retryable: false });
      return;
    }
    this.toasts.show(message, 'error');
    const known: Partial<Record<FieldName, string>> = {};
    for (const name of ['title', 'description'] as const) {
      if (fieldErrors[name]) known[name] = fieldErrors[name];
    }
    this.serverErrors.set(known);
    this.focusFirstProblem();
  }

  private errorFor(name: FieldName): string | null {
    this.formEvents();
    const control = this.form.controls[name];
    if (control.touched || this.submitted()) {
      const key = Object.keys(control.errors ?? {})[0];
      if (key) return MESSAGES[name][key] ?? null;
    }
    return this.serverErrors()[name] ?? null;
  }

  private focusFirstProblem(): void {
    const target = this.titleError()
      ? this.titleInput()
      : this.descriptionError()
        ? this.descriptionInput()
        : null;
    target?.nativeElement.focus();
  }
}
