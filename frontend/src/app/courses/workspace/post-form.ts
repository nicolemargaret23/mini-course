import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Button } from '../../ui/button/button';
import { ToastService } from '../../ui/toast/toast.service';
import { toApiError } from '../api-error';
import { LinkInput, Post } from '../post.model';
import { PostService } from '../post.service';
import { ALLOWED_EXTENSIONS, checkFiles, checkLinks, formatBytes } from '../post.utils';
import { Topic } from '../topic.model';
import { LinkEditor } from './link-editor';
import { bodyError, PostFields, postForm, titleError } from './post-fields';

/** The new post form, with links, files, upload progress and Cancel. */
@Component({
  selector: 'app-post-form',
  imports: [Button, LinkEditor, PostFields, ReactiveFormsModule],
  template: `
    @if (!open()) {
      <button appButton type="button" class="open-form" (click)="show()">
        <span aria-hidden="true">+</span> New post
      </button>
    }
    <!-- Hidden, not removed, so Close keeps what was typed and chosen. -->
    <form
      class="group panel"
      [hidden]="!open()"
      [formGroup]="form"
      (ngSubmit)="submit()"
      novalidate
    >
      <h2>New post</h2>
      <app-post-fields [form]="form" [topics]="topics()" prefix="new" [errors]="errors()" />
      <app-link-editor
        prefix="new"
        [(links)]="links"
        [disabled]="uploading()"
        [serverError]="errors()['links']"
      />

      <div class="group">
        <div class="row">
          <button
            appButton
            variant="secondary"
            type="button"
            class="choose"
            [disabled]="uploading()"
            (click)="picker.click()"
          >
            Choose files
          </button>
          <input #picker hidden type="file" multiple [accept]="accept" (change)="choose($event)" />
        </div>
        <p class="meta">
          Up to 5 files, 50 MB each, 100 MB together: PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX,
          XLSX or TXT.
        </p>
        @if (files().length) {
          <ul class="items" aria-label="Chosen files">
            @for (file of files(); track $index) {
              <li class="row">
                <span class="name">{{ file.name }} <span class="meta">{{ size(file.size) }}</span></span>
                <button
                  appButton
                  variant="secondary"
                  type="button"
                  [disabled]="uploading()"
                  (click)="removeFile($index)"
                >
                  Remove <span class="visually-hidden">{{ file.name }}</span>
                </button>
              </li>
            }
          </ul>
        }
        <div aria-live="polite">
          @for (message of fileMessages(); track message) {
            <p class="field-error">{{ message }}</p>
          }
        </div>
      </div>

      @if (uploading()) {
        <div class="row">
          <div
            class="bar"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin="0"
            aria-valuemax="100"
            [attr.aria-valuenow]="percent()"
          >
            <div class="fill" [style.width.%]="percent()"></div>
          </div>
          <span class="percent">{{ percent() }}%</span>
          <button appButton variant="secondary" type="button" class="cancel" (click)="cancel()">
            Cancel
          </button>
        </div>
      }

      <div class="row">
        <button #postButton appButton type="submit" class="post" [disabled]="!canPost()">
          {{ uploading() ? 'Posting…' : 'Post' }}
        </button>
        <button
          appButton
          variant="secondary"
          type="button"
          class="close-form"
          [disabled]="uploading()"
          (click)="close()"
        >
          Close
        </button>
      </div>
    </form>
  `,
  styleUrl: './post-form.scss',
})
export class PostForm {
  readonly courseId = input.required<number>();
  readonly topics = input.required<readonly Topic[]>();
  readonly created = output<Post>();
  /** A failed or cancelled upload: what is on screen may no longer match the server. */
  readonly stale = output<void>();

  private readonly service = inject(PostService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly linkEditor = viewChild.required(LinkEditor);
  private readonly postButton = viewChild.required('postButton', { read: ElementRef });

  protected readonly open = signal(false);
  protected readonly form = postForm();
  protected readonly links = signal<readonly LinkInput[]>([]);
  protected readonly files = signal<readonly File[]>([]);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly uploading = signal(false);
  protected readonly percent = signal(0);
  protected readonly accept = ALLOWED_EXTENSIONS.join(',');
  protected readonly size = formatBytes;

  private readonly title = toSignal(this.form.controls.title.valueChanges, { initialValue: '' });
  protected readonly canPost = computed(() => !this.uploading() && !titleError(this.title()));
  protected readonly fileMessages = computed(() => {
    const server = this.errors()['files'];
    return [...new Set([...checkFiles(this.files()), ...(server ? [server] : [])])];
  });

  private upload?: Subscription;

  constructor() {
    // A deleted topic cannot stay selected.
    effect(() => {
      const topics = this.topics();
      const { topicId } = this.form.controls;
      if (topicId.value !== null && !topics.some((t) => t.id === topicId.value)) {
        topicId.setValue(null);
      }
    });
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.errors.set({}));
  }

  protected show(): void {
    this.open.set(true);
    this.focusLater(() => this.host.nativeElement.querySelector<HTMLElement>('.title-input'));
  }

  protected close(): void {
    this.open.set(false);
    this.focusLater(() => this.host.nativeElement.querySelector<HTMLElement>('.open-form'));
  }

  protected choose(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const chosen = Array.from(picker.files ?? []);
    picker.value = ''; // So the same file can be chosen again after Remove.
    this.files.update((all) => [...all, ...chosen]);
    this.errors.set({});
  }

  protected removeFile(index: number): void {
    this.files.update((all) => all.filter((_, i) => i !== index));
    this.errors.set({});
    // The focused Remove button is gone, so hand focus to Choose files.
    this.focusLater(() => this.host.nativeElement.querySelector<HTMLElement>('.choose'));
  }

  protected submit(): void {
    if (!this.canPost()) return;
    const linkOk = this.linkEditor().flush();
    const { title, body, topicId } = this.form.getRawValue();
    const problem = bodyError(body) ?? checkLinks(this.links())[0] ?? checkFiles(this.files())[0];
    if (!linkOk || problem) {
      this.toasts.show(problem ?? 'Fix the link before posting.', 'error');
      return;
    }

    this.errors.set({});
    this.percent.set(0);
    this.setUploading(true);
    this.upload = this.service
      .create(this.courseId(), {
        title: title.trim(),
        body: body.trim() ? body : null,
        topicId,
        links: this.links(),
        files: this.files(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          if (event.kind === 'progress') {
            if (event.percent !== null) this.percent.set(event.percent);
            return;
          }
          this.setUploading(false);
          this.clear();
          this.toasts.show('Post added');
          this.created.emit(event.post);
        },
        error: (err: HttpErrorResponse) => {
          const { message, fieldErrors } = toApiError(err);
          this.setUploading(false);
          this.errors.set(fieldErrors);
          this.toasts.show(message, 'error');
          this.stale.emit();
        },
      });
  }

  protected cancel(): void {
    this.upload?.unsubscribe(); // Aborts the request.
    this.setUploading(false);
    this.toasts.show('Upload cancelled.', 'error');
    this.stale.emit();
    this.focusLater(() => this.postButton().nativeElement);
  }

  private setUploading(uploading: boolean): void {
    this.uploading.set(uploading);
    // emitEvent: false, so enabling again does not wipe the server's field messages.
    if (uploading) this.form.disable({ emitEvent: false });
    else this.form.enable({ emitEvent: false });
  }

  private clear(): void {
    this.form.reset();
    this.links.set([]);
    this.files.set([]);
    this.linkEditor().reset();
    this.close();
  }

  private focusLater(target: () => HTMLElement | null): void {
    afterNextRender(() => target()?.focus(), { injector: this.injector });
  }
}
