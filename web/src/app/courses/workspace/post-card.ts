import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { Button } from '../../ui/button/button';
import { ToastService } from '../../ui/toast/toast.service';
import { toApiError } from '../api-error';
import { LinkInput, Post, PostFile } from '../post.model';
import { PostService } from '../post.service';
import { checkLinks, formatBytes, linkHost } from '../post.utils';
import { Topic } from '../topic.model';
import { FileActions } from './file-actions.service';
import { FileMedia } from './file-media';
import { LinkEditor } from './link-editor';
import { bodyError, PostFields, postForm, PostFormGroup, titleError } from './post-fields';

/** One post: its text, links and files, or the inline edit form. */
@Component({
  selector: 'app-post-card',
  imports: [Button, DatePipe, FileMedia, LinkEditor, PostFields, ReactiveFormsModule],
  template: `
    <article class="group panel">
      @if (form(); as f) {
        <form class="group" [formGroup]="f" (ngSubmit)="save()" novalidate>
          <h3>Edit post</h3>
          <app-post-fields
            [form]="f"
            [topics]="topics()"
            [prefix]="'edit-' + post().id"
            [errors]="errors()"
          />
          <app-link-editor
            [prefix]="'edit-' + post().id"
            [(links)]="links"
            [disabled]="saving()"
            [serverError]="errors()['links']"
          />
          <p class="meta">Files cannot be changed here.</p>
          <div class="row">
            <button appButton type="submit" [disabled]="saving()">
              {{ saving() ? 'Saving…' : 'Save' }}
            </button>
            <button
              appButton
              variant="secondary"
              type="button"
              [disabled]="saving()"
              (click)="stopEdit()"
            >
              Cancel
            </button>
          </div>
        </form>
      } @else {
        <header>
          <h3>{{ post().title }}</h3>
          <p class="meta">
            <time [attr.datetime]="post().createdAt">{{ post().createdAt | date: 'medium' }}</time>
          </p>
          <p class="topic">{{ topicName() }}</p>
        </header>
        @if (post().body) {
          <p class="body">{{ post().body }}</p>
        }
        @if (post().links.length) {
          <ul class="items" aria-label="Links">
            @for (link of post().links; track link.id) {
              <li class="name">
                <a [href]="link.url" target="_blank" rel="noopener noreferrer">
                  {{ link.label || link.url }}
                  <span class="visually-hidden">(opens in a new tab)</span>
                </a>
                <span class="meta">{{ link.host }}</span>
              </li>
            }
          </ul>
        }
        @if (post().files.length) {
          <ul class="items" aria-label="Files">
            @for (file of post().files; track file.id) {
              <li class="file">
                @if (file.kind === 'video' || file.kind === 'image') {
                  <app-file-media
                    [courseId]="post().courseId"
                    [postId]="post().id"
                    [file]="file"
                    (stale)="stale.emit()"
                  />
                }
                <div class="row">
                  <span class="name">
                    @if (file.kind === 'pdf' || file.kind === 'image') {
                      <button type="button" class="file-link open-file" (click)="openFile(file)">
                        {{ file.name }} <span class="meta">(opens in a new tab)</span>
                      </button>
                    } @else {
                      <button type="button" class="file-link download-file" (click)="downloadFile(file)">
                        Download {{ file.name }}
                      </button>
                    }
                    <span class="meta">{{ size(file.sizeBytes) }}</span>
                  </span>
                  <button
                    appButton
                    variant="danger-outline"
                    type="button"
                    class="delete-file"
                    (click)="removeFile.emit(file)"
                  >
                    Delete file <span class="visually-hidden">{{ file.name }}</span>
                  </button>
                </div>
              </li>
            }
          </ul>
        }
        <div class="row">
          <button #editButton appButton variant="secondary" type="button" class="edit" (click)="startEdit()">
            Edit <span class="visually-hidden">{{ post().title }}</span>
          </button>
          <button
            appButton
            variant="danger-outline"
            type="button"
            class="delete-post"
            (click)="removePost.emit()"
          >
            Delete post <span class="visually-hidden">{{ post().title }}</span>
          </button>
        </div>
      }
    </article>
  `,
  styleUrl: './post-card.scss',
})
export class PostCard {
  readonly post = input.required<Post>();
  readonly topics = input.required<readonly Topic[]>();
  readonly topicName = input.required<string>();
  /** The post as just saved, to show at once. */
  readonly saved = output<Post>();
  readonly removePost = output<void>();
  readonly removeFile = output<PostFile>();
  readonly stale = output<void>();

  private readonly service = inject(PostService);
  private readonly toasts = inject(ToastService);
  private readonly files = inject(FileActions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly linkEditor = viewChild(LinkEditor);
  private readonly editButton = viewChild('editButton', { read: ElementRef });

  /** Set while editing. */
  protected readonly form = signal<PostFormGroup | null>(null);
  protected readonly links = signal<readonly LinkInput[]>([]);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly saving = signal(false);
  protected readonly size = formatBytes;

  protected openFile(file: PostFile): void {
    const { courseId, id } = this.post();
    this.run(this.files.open(courseId, id, file.id));
  }

  protected downloadFile(file: PostFile): void {
    const { courseId, id } = this.post();
    this.run(this.files.download(courseId, id, file.id));
  }

  private run(action: Observable<void>): void {
    action
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => this.stale.emit() });
  }

  protected startEdit(): void {
    const { title, body, topicId, links } = this.post();
    this.links.set(links.map(({ url, label }) => ({ url, label })));
    this.errors.set({});
    const form = postForm(title, body ?? '', topicId);
    form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.errors.set({}));
    this.form.set(form);
    this.focusLater(() => this.host.nativeElement.querySelector<HTMLElement>('.title-input'));
  }

  protected stopEdit(): void {
    this.form.set(null);
    this.focusLater(() => this.editButton()?.nativeElement);
  }

  protected save(): void {
    const form = this.form();
    if (!form || this.saving()) return;
    form.markAllAsTouched();
    const linkOk = this.linkEditor()?.flush() ?? true;
    const { title, body, topicId } = form.getRawValue();
    const problem = titleError(title) ?? bodyError(body) ?? checkLinks(this.links())[0];
    if (!linkOk || problem) {
      this.toasts.show(problem ?? 'Fix the link before saving.', 'error');
      return;
    }

    const post = this.post();
    const input = {
      title: title.trim(),
      body: body.trim() ? body : null,
      topicId: this.topics().some((t) => t.id === topicId) ? topicId : null,
      links: this.links(),
    };
    this.errors.set({});
    this.saving.set(true);
    this.service
      .update(post.courseId, post.id, input)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toasts.show('Post saved');
          // Link ids and hosts come from the server; these stand in until the list is read again.
          const links = input.links.map((link, i) => ({
            id: -(i + 1),
            url: link.url,
            label: link.label ?? null,
            host: linkHost(link.url) ?? '',
          }));
          this.saved.emit({ ...post, ...input, links });
          this.stopEdit();
        },
        error: (err: HttpErrorResponse) => {
          const { message, fieldErrors } = toApiError(err);
          this.saving.set(false);
          this.errors.set(fieldErrors);
          this.toasts.show(message, 'error');
          this.stale.emit();
        },
      });
  }

  private focusLater(target: () => HTMLElement | null | undefined): void {
    afterNextRender(() => target()?.focus(), { injector: this.injector });
  }
}
