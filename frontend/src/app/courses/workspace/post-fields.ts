import { ChangeDetectorRef, Component, DestroyRef, inject, input, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Topic } from '../topic.model';

export const MAX_BODY_LENGTH = 2000;

export function postForm(title = '', body = '', topicId: number | null = null) {
  return new FormGroup({
    title: new FormControl(title, { nonNullable: true }),
    body: new FormControl(body, { nonNullable: true }),
    topicId: new FormControl<number | null>(topicId),
  });
}
export type PostFormGroup = ReturnType<typeof postForm>;

/** Same rules and wording as the API. */
export function titleError(title: string): string | null {
  const length = title.trim().length;
  if (length === 0) return 'Title is required.';
  if (length < 3) return 'Title must be at least 3 characters.';
  return length > 100 ? 'Title must be 100 characters or fewer.' : null;
}

export function bodyError(body: string): string | null {
  return body.trim() && body.length > MAX_BODY_LENGTH
    ? `Text must be ${MAX_BODY_LENGTH} characters or fewer.`
    : null;
}

/** Title, text and topic: shared by the new post form and the inline edit. */
@Component({
  selector: 'app-post-fields',
  imports: [ReactiveFormsModule],
  template: `
    <div class="group" [formGroup]="form()">
      <div>
        <label [for]="prefix() + '-title'">Title</label>
        <input
          [id]="prefix() + '-title'"
          class="title-input"
          type="text"
          autocomplete="off"
          formControlName="title"
          [attr.aria-invalid]="titleMessage() ? 'true' : null"
          [attr.aria-describedby]="titleMessage() ? prefix() + '-title-error' : null"
        />
        @if (titleMessage(); as message) {
          <p class="field-error" [id]="prefix() + '-title-error'">{{ message }}</p>
        }
      </div>
      <div>
        <label [for]="prefix() + '-body'">Text <span class="meta">(optional)</span></label>
        <textarea
          [id]="prefix() + '-body'"
          rows="4"
          formControlName="body"
          [attr.aria-invalid]="bodyMessage() ? 'true' : null"
          [attr.aria-describedby]="prefix() + '-body-count'"
        ></textarea>
        <p class="meta count" [id]="prefix() + '-body-count'">
          {{ form().controls.body.value.length }} / {{ max }} characters
        </p>
        @if (bodyMessage(); as message) {
          <p class="field-error">{{ message }}</p>
        }
      </div>
      <div>
        <label [for]="prefix() + '-topic'">Topic</label>
        <select [id]="prefix() + '-topic'" formControlName="topicId">
          <option [ngValue]="null">No topic</option>
          @for (topic of topics(); track topic.id) {
            <option [ngValue]="topic.id">{{ topic.name }}</option>
          }
        </select>
        @if (errors()['topicId']; as message) {
          <p class="field-error">{{ message }}</p>
        }
      </div>
    </div>
  `,
  styleUrl: './post-fields.scss',
})
export class PostFields implements OnInit {
  readonly form = input.required<PostFormGroup>();
  readonly topics = input.required<readonly Topic[]>();
  /** Makes the ids unique when several forms are on the page. */
  readonly prefix = input.required<string>();
  /** Field messages from a 400. */
  readonly errors = input<Record<string, string>>({});

  protected readonly max = MAX_BODY_LENGTH;
  private readonly changes = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // Form state is not a signal, so a reset or markAllAsTouched from the parent must redraw this view.
    this.form()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.changes.markForCheck());
  }

  protected titleMessage(): string | null {
    const { value, touched } = this.form().controls.title;
    return (touched ? titleError(value) : null) ?? this.errors()['title'] ?? null;
  }

  protected bodyMessage(): string | null {
    return bodyError(this.form().controls.body.value) ?? this.errors()['body'] ?? null;
  }
}
