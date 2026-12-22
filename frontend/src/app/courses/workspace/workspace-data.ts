import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, forkJoin, Subject, switchMap } from 'rxjs';
import { toApiError } from '../api-error';
import { Post } from '../post.model';
import { PostService } from '../post.service';
import { Topic } from '../topic.model';
import { TopicService } from '../topic.service';

/** The course's topics and posts, shared by both tabs. Provided by Workspace. */
@Injectable()
export class WorkspaceData {
  private readonly postService = inject(PostService);
  private readonly topicService = inject(TopicService);
  private readonly destroyRef = inject(DestroyRef);

  readonly posts = signal<readonly Post[]>([]);
  readonly topics = signal<readonly Topic[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<{ message: string; retryable: boolean } | null>(null);

  private courseId = 0;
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

  load(courseId = this.courseId): void {
    this.courseId = courseId;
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

  refresh(): void {
    this.refresh$.next();
  }

  /** Takes a deleted file off the screen at once. */
  dropFile(postId: number, fileId: string): void {
    this.posts.update((all) =>
      all.map((p) =>
        p.id === postId ? { ...p, files: p.files.filter((f) => f.id !== fileId) } : p,
      ),
    );
  }

  private fetch() {
    return forkJoin({
      topics: this.topicService.list(this.courseId),
      posts: this.postService.list(this.courseId),
    });
  }
}
