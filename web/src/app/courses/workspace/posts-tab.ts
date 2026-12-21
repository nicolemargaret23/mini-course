import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, forkJoin, Subject, switchMap } from 'rxjs';
import { Button } from '../../ui/button/button';
import { Dialog } from '../../ui/dialog/dialog';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { ErrorBanner } from '../../ui/error-banner/error-banner';
import { LoadingState } from '../../ui/loading-state/loading-state';
import { ToastService } from '../../ui/toast/toast.service';
import { toApiError } from '../api-error';
import { Post, PostFile } from '../post.model';
import { PostService } from '../post.service';
import { Topic } from '../topic.model';
import { TopicService } from '../topic.service';
import { PostCard } from './post-card';
import { PostForm } from './post-form';
import { TopicBar, TopicFilter } from './topic-bar';

type Pending =
  | { kind: 'topic'; topic: Topic }
  | { kind: 'post'; post: Post }
  | { kind: 'file'; post: Post; file: PostFile };

/** Loads topics and posts, owns the lists, and confirms every delete. */
@Component({
  selector: 'app-posts-tab',
  imports: [Button, Dialog, EmptyState, ErrorBanner, LoadingState, PostCard, PostForm, TopicBar],
  template: `
    @if (loading()) {
      <app-loading-state [count]="2" label="Loading posts…" />
    } @else if (loadError(); as problem) {
      <app-error-banner
        [message]="problem.message"
        [retryable]="problem.retryable"
        (retry)="load()"
      />
    } @else {
      <app-topic-bar
        [courseId]="courseId()"
        [topics]="topics()"
        [posts]="posts()"
        [selected]="filter()"
        (selectedChange)="selected.set($event)"
        (changed)="topicChanged($event)"
        (removeTopic)="pending.set({ kind: 'topic', topic: $event })"
        (stale)="refresh()"
      />
      <app-post-form
        [courseId]="courseId()"
        [topics]="topics()"
        (created)="postCreated($event)"
        (stale)="refresh()"
      />

      <h2 class="list-heading" tabindex="-1">Posts</h2>
      <!-- Filtered posts are hidden, not removed, so an unsaved edit survives a chip click. -->
      <ul class="list">
        @for (post of posts(); track post.id) {
          <li [hidden]="!matches(post)">
            <app-post-card
              [post]="post"
              [topics]="topics()"
              [topicName]="topicName(post.topicId)"
              (saved)="postSaved($event)"
              (removePost)="pending.set({ kind: 'post', post })"
              (removeFile)="pending.set({ kind: 'file', post, file: $event })"
              (stale)="refresh()"
            />
          </li>
        }
      </ul>
      @if (!posts().length) {
        <app-empty-state heading="No posts yet" message="Use New post to write the first one." />
      } @else if (!anyVisible()) {
        <p class="none">No posts in this topic.</p>
      }
    }

    <app-dialog
      [heading]="question().heading"
      [open]="pending() !== null"
      (openChange)="dialogChanged($event)"
      [dismissible]="!deleting()"
    >
      <p>{{ question().message }}</p>
      <button
        appButton
        dialogAction
        variant="secondary"
        type="button"
        [disabled]="deleting()"
        (click)="pending.set(null)"
      >
        Cancel
      </button>
      <button
        appButton
        dialogAction
        variant="danger"
        type="button"
        class="confirm-delete"
        [disabled]="deleting()"
        (click)="confirmDelete()"
      >
        {{ deleting() ? 'Deleting…' : 'Delete' }}
      </button>
    </app-dialog>
  `,
  styleUrl: './posts-tab.scss',
})
export class PostsTab implements OnInit {
  readonly courseId = input.required<number>();

  private readonly postService = inject(PostService);
  private readonly topicService = inject(TopicService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly posts = signal<readonly Post[]>([]);
  protected readonly topics = signal<readonly Topic[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<{ message: string; retryable: boolean } | null>(null);
  protected readonly selected = signal<TopicFilter>('all');
  protected readonly pending = signal<Pending | null>(null);
  protected readonly deleting = signal(false);

  /** A topic that no longer exists falls back to All. */
  protected readonly filter = computed<TopicFilter>(() => {
    const selected = this.selected();
    return typeof selected === 'number' && !this.topics().some((t) => t.id === selected)
      ? 'all'
      : selected;
  });
  protected readonly anyVisible = computed(() => this.posts().some((p) => this.matches(p)));

  protected readonly question = computed(() => {
    const pending = this.pending();
    switch (pending?.kind) {
      case 'topic':
        return {
          heading: `Delete topic ${pending.topic.name}?`,
          message: 'Its posts are kept and move to No topic.',
        };
      case 'post':
        return {
          heading: `Delete ${pending.post.title}?`,
          message: 'Its files and links go with it. This cannot be undone.',
        };
      case 'file':
        return { heading: `Delete ${pending.file.name}?`, message: 'This cannot be undone.' };
      default:
        return { heading: '', message: '' };
    }
  });

  private readonly refresh$ = new Subject<void>();

  constructor() {
    // Re-reads quietly after a change. switchMap drops an older answer still on its way.
    this.refresh$
      .pipe(
        switchMap(() => this.fetch().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(),
      )
      .subscribe(({ topics, posts }) => {
        this.topics.set(topics);
        this.posts.set(posts);
      });
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.fetch()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ topics, posts }) => {
          this.topics.set(topics);
          this.posts.set(posts);
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          this.loadError.set({ message: toApiError(err).message, retryable: err.status !== 404 });
        },
      });
  }

  protected refresh(): void {
    this.refresh$.next();
  }

  private fetch() {
    const courseId = this.courseId();
    return forkJoin({
      topics: this.topicService.list(courseId),
      posts: this.postService.list(courseId),
    });
  }

  protected matches(post: Post): boolean {
    const filter = this.filter();
    if (filter === 'all') return true;
    return post.topicId === (filter === 'none' ? null : filter);
  }

  protected topicName(topicId: number | null): string {
    return this.topics().find((t) => t.id === topicId)?.name ?? 'No topic';
  }

  protected postCreated(post: Post): void {
    this.posts.update((all) => [post, ...all.filter((p) => p.id !== post.id)]);
    if (!this.matches(post)) this.selected.set('all'); // Never hide what was just posted.
    this.refresh();
  }

  protected postSaved(post: Post): void {
    this.posts.update((all) => all.map((p) => (p.id === post.id ? post : p)));
    this.refresh();
  }

  protected topicChanged(topic: Topic): void {
    this.topics.update((all) =>
      [...all.filter((t) => t.id !== topic.id), topic].sort((a, b) => a.name.localeCompare(b.name)),
    );
    this.refresh();
  }

  protected dialogChanged(open: boolean): void {
    if (!open) this.pending.set(null);
  }

  protected confirmDelete(): void {
    const pending = this.pending();
    if (!pending || this.deleting()) return;

    const courseId = this.courseId();
    const request =
      pending.kind === 'topic'
        ? this.topicService.delete(courseId, pending.topic.id)
        : pending.kind === 'post'
          ? this.postService.delete(courseId, pending.post.id)
          : this.postService.deleteFile(courseId, pending.post.id, pending.file.id);

    this.deleting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pending.set(null);
        this.remove(pending);
        this.refresh();
        // The button that opened the dialog is gone.
        afterNextRender(
          () => this.host.nativeElement.querySelector<HTMLElement>('.list-heading')?.focus(),
          { injector: this.injector },
        );
      },
      error: (err: HttpErrorResponse) => {
        this.deleting.set(false);
        this.pending.set(null);
        this.toasts.show(toApiError(err).message, 'error');
        this.refresh();
      },
    });
  }

  private remove(pending: Pending): void {
    switch (pending.kind) {
      case 'topic': {
        const { id } = pending.topic;
        this.topics.update((all) => all.filter((t) => t.id !== id));
        this.posts.update((all) =>
          all.map((p) => (p.topicId === id ? { ...p, topicId: null } : p)),
        );
        this.selected.set('all');
        this.toasts.show('Topic deleted');
        break;
      }
      case 'post':
        this.posts.update((all) => all.filter((p) => p.id !== pending.post.id));
        this.toasts.show('Post deleted');
        break;
      case 'file':
        this.posts.update((all) =>
          all.map((p) =>
            p.id === pending.post.id
              ? { ...p, files: p.files.filter((f) => f.id !== pending.file.id) }
              : p,
          ),
        );
        this.toasts.show('File deleted');
        break;
    }
  }
}
