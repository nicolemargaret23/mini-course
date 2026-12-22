import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, input, model, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { Button } from '../../ui/button/button';
import { Dialog } from '../../ui/dialog/dialog';
import { ToastService } from '../../ui/toast/toast.service';
import { toApiError } from '../api-error';
import { Post } from '../post.model';
import { Topic } from '../topic.model';
import { TopicService } from '../topic.service';

/** 'all' posts, 'none' for posts with no topic, or a topic id. */
export type TopicFilter = 'all' | 'none' | number;

/** Topic chips with counts, plus New, Rename and Delete topic. Delete is confirmed by the parent. */
@Component({
  selector: 'app-topic-bar',
  imports: [Button, Dialog],
  template: `
    <div class="chips" role="group" aria-label="Filter posts by topic">
      @for (chip of chips(); track chip.value) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="selected() === chip.value"
          (click)="selected.set(chip.value)"
        >
          {{ chip.name }} ({{ chip.count }})
        </button>
      }
    </div>
    <div class="tools">
      <button appButton variant="secondary" type="button" class="new-topic" (click)="open(null)">
        <span aria-hidden="true">+</span> New topic
      </button>
      @if (current(); as topic) {
        <button appButton variant="secondary" type="button" class="rename-topic" (click)="open(topic)">
          Rename topic
        </button>
        <button
          appButton
          variant="danger-outline"
          type="button"
          class="delete-topic"
          (click)="removeTopic.emit(topic)"
        >
          Delete topic
        </button>
      }
    </div>

    <app-dialog
      [heading]="editing() ? 'Rename topic' : 'New topic'"
      [open]="dialogOpen()"
      (openChange)="dialogOpen.set($event)"
      [dismissible]="!saving()"
    >
      <form id="topic-form" (submit)="$event.preventDefault(); save()" novalidate>
        <label for="topic-name">Name</label>
        <input
          #nameInput
          id="topic-name"
          type="text"
          autocomplete="off"
          [value]="name()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="error() ? 'topic-name-error' : null"
          (input)="name.set(nameInput.value); error.set(null)"
        />
        @if (error(); as message) {
          <p class="field-error" id="topic-name-error" role="alert">{{ message }}</p>
        }
      </form>
      <button
        appButton
        dialogAction
        variant="secondary"
        type="button"
        [disabled]="saving()"
        (click)="dialogOpen.set(false)"
      >
        Cancel
      </button>
      <button appButton dialogAction type="submit" form="topic-form" [disabled]="saving()">
        {{ saving() ? 'Saving…' : 'Save' }}
      </button>
    </app-dialog>
  `,
  styleUrl: './topic-bar.scss',
})
export class TopicBar {
  readonly courseId = input.required<number>();
  readonly topics = input.required<readonly Topic[]>();
  readonly posts = input.required<readonly Post[]>();
  readonly selected = model.required<TopicFilter>();
  /** A topic that was just added or renamed. */
  readonly changed = output<Topic>();
  readonly removeTopic = output<Topic>();
  readonly stale = output<void>();

  private readonly service = inject(TopicService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly dialogOpen = signal(false);
  /** The topic being renamed; null for a new one. */
  protected readonly editing = signal<Topic | null>(null);
  protected readonly name = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly current = computed(() => this.topics().find((t) => t.id === this.selected()));

  protected readonly chips = computed(() => {
    const posts = this.posts();
    const count = (topicId: number | null) => posts.filter((p) => p.topicId === topicId).length;
    return [
      { value: 'all' as TopicFilter, name: 'All', count: posts.length },
      ...this.topics().map((t) => ({ value: t.id as TopicFilter, name: t.name, count: count(t.id) })),
      { value: 'none' as TopicFilter, name: 'No topic', count: count(null) },
    ];
  });

  protected open(topic: Topic | null): void {
    this.editing.set(topic);
    this.name.set(topic?.name ?? '');
    this.error.set(null);
    this.dialogOpen.set(true);
  }

  protected save(): void {
    if (this.saving()) return;
    const name = this.name().trim();
    if (name.length < 2 || name.length > 60) {
      const message = name ? 'Name must be 2 to 60 characters.' : 'Name is required.';
      this.error.set(message);
      this.toasts.show(message, 'error');
      return;
    }

    const topic = this.editing();
    const request: Observable<Topic | void> = topic
      ? this.service.rename(this.courseId(), topic.id, name)
      : this.service.create(this.courseId(), name);
    this.saving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.dialogOpen.set(false);
        this.toasts.show(topic ? 'Topic renamed' : 'Topic added');
        const result = topic ? { ...topic, name } : (created as Topic);
        this.changed.emit(result);
      },
      error: (err: HttpErrorResponse) => {
        const { message, fieldErrors } = toApiError(err);
        this.saving.set(false);
        this.toasts.show(message, 'error');
        if (fieldErrors['name']) {
          this.error.set(fieldErrors['name']);
        } else {
          this.dialogOpen.set(false);
          this.stale.emit();
        }
      },
    });
  }
}
