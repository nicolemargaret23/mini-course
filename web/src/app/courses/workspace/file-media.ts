import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Button } from '../../ui/button/button';
import { toApiError } from '../api-error';
import { PostFile } from '../post.model';
import { PostService } from '../post.service';

/** A video or image preview. Its signed link lasts 5 minutes, so a failed load asks for one new link. */
@Component({
  selector: 'app-file-media',
  imports: [Button],
  template: `
    @if (problem(); as message) {
      <p role="alert">{{ message }}</p>
      <button appButton variant="secondary" type="button" class="retry" (click)="tryAgain()">
        Try again <span class="visually-hidden">{{ file().name }}</span>
      </button>
    } @else if (src(); as url) {
      @if (file().kind === 'video') {
        <video
          #video
          controls
          preload="metadata"
          [src]="url"
          [attr.aria-label]="file().name"
          (loadedmetadata)="resume(video)"
          (timeupdate)="progressed(video)"
          (error)="failed(video)"
        ></video>
      } @else {
        <img [src]="url" [alt]="'Preview of ' + file().name" (load)="retried = false" (error)="failed()" />
      }
    }
  `,
  styleUrl: './file-media.scss',
})
export class FileMedia implements OnInit {
  readonly courseId = input.required<number>();
  readonly postId = input.required<number>();
  readonly file = input.required<PostFile>();
  /** The API says the file is gone. */
  readonly stale = output<void>();

  private readonly service = inject(PostService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly src = signal<string | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected retried = false;
  private resumeAt = 0;
  private wasPlaying = false;

  ngOnInit(): void {
    this.load();
  }

  protected failed(video?: HTMLVideoElement): void {
    if (this.retried) {
      this.problem.set('Could not load this file.');
      return;
    }
    this.retried = true;
    this.resumeAt = video?.currentTime ?? 0;
    this.wasPlaying = video ? !video.paused : false;
    this.load();
  }

  protected resume(video: HTMLVideoElement): void {
    if (this.resumeAt) video.currentTime = this.resumeAt;
    if (this.wasPlaying) video.play()?.catch(() => undefined);
    this.wasPlaying = false;
  }

  /** Playing past the point of failure earns another automatic retry, so a broken file cannot loop. */
  protected progressed(video: HTMLVideoElement): void {
    if (video.currentTime > this.resumeAt + 1) this.retried = false;
  }

  protected tryAgain(): void {
    this.retried = false;
    this.problem.set(null);
    this.src.set(null);
    this.load();
  }

  private load(): void {
    this.service
      .fileLink(this.courseId(), this.postId(), this.file().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (url) => this.src.set(url),
        error: (err: HttpErrorResponse) => {
          this.problem.set(toApiError(err).message);
          if (err.status === 404) this.stale.emit();
        },
      });
  }
}
