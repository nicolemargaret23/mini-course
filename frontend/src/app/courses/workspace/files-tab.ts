import { DatePipe } from '@angular/common';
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
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { Button } from '../../ui/button/button';
import { Dialog } from '../../ui/dialog/dialog';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { ErrorBanner } from '../../ui/error-banner/error-banner';
import { LoadingState } from '../../ui/loading-state/loading-state';
import { ToastService } from '../../ui/toast/toast.service';
import { toApiError } from '../api-error';
import { LibraryItem } from '../post.model';
import { PostService } from '../post.service';
import {
  FileFilterType,
  FileSortKey,
  FileTopicFilter,
  filterFiles,
  formatBytes,
  sortFiles,
  toLibraryItems,
} from '../post.utils';
import { FileActions } from './file-actions.service';
import { WorkspaceData } from './workspace-data';

const KIND_LABELS: Record<LibraryItem['kind'], string> = {
  pdf: 'PDF',
  video: 'Video',
  image: 'Image',
  document: 'Document',
  text: 'Text',
  link: 'Link',
};

/** "Files and links": every file and link of the course, with filters, search and sort. */
@Component({
  selector: 'app-files-tab',
  imports: [Button, DatePipe, Dialog, EmptyState, ErrorBanner, LoadingState],
  template: `
    @if (data.loading()) {
      <app-loading-state [count]="2" label="Loading files…" />
    } @else if (data.loadError(); as problem) {
      <app-error-banner
        [message]="problem.message"
        [retryable]="problem.retryable"
        (retry)="data.load()"
      />
    } @else {
      <h2 class="heading visually-hidden" tabindex="-1">Files and links</h2>
      @if (!items().length) {
        <app-empty-state
          heading="No files yet"
          message="Files and links you add to posts show up here."
        />
      } @else {
        <div class="controls">
          <div>
            <label for="files-type">Type</label>
            <select #typeSelect id="files-type" (change)="setType(typeSelect.value)">
              @for (option of types; track option.value) {
                <option [value]="option.value" [selected]="type() === option.value">
                  {{ option.label }}
                </option>
              }
            </select>
          </div>
          <div>
            <label for="files-topic">Topic</label>
            <select #topicSelect id="files-topic" (change)="setTopic(topicSelect.value)">
              <option value="all" [selected]="topic() === 'all'">All</option>
              @for (t of data.topics(); track t.id) {
                <option [value]="t.id" [selected]="topic() === t.id">{{ t.name }}</option>
              }
              <option value="none" [selected]="topic() === 'none'">No topic</option>
            </select>
          </div>
          <div>
            <label for="files-search">Search files and links</label>
            <input
              #search
              id="files-search"
              type="search"
              placeholder="Search by title..."
              autocomplete="off"
              [value]="text()"
              (input)="text.set(search.value)"
            />
          </div>
          <div>
            <label for="files-sort">Sort</label>
            <select #sortSelect id="files-sort" (change)="setSort(sortSelect.value)">
              @for (option of sorts; track option.value) {
                <option [value]="option.value" [selected]="sort() === option.value">
                  {{ option.label }}
                </option>
              }
            </select>
          </div>
        </div>

        <p class="meta count" role="status">Showing {{ shown().length }} of {{ items().length }} files</p>

        @if (!shown().length) {
          <div class="none">
            <p>No files match these filters.</p>
            <button appButton variant="secondary" type="button" class="clear" (click)="clear()">
              Clear filters
            </button>
          </div>
        }
        <ul class="items">
          @for (item of shown(); track item.key) {
            <li class="entry">
              <div class="info">
                <span class="kind">
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    @switch (item.kind) {
                      @case ('link') {
                        <path d="M10 14l4-4M8 11l-3 3a3.5 3.5 0 005 5l3-3M16 13l3-3a3.5 3.5 0 00-5-5l-3 3" />
                      }
                      @case ('video') {
                        <path d="M4 6h11v12H4zM15 10l5-3v10l-5-3" />
                      }
                      @case ('image') {
                        <path d="M4 5h16v14H4zM4 16l5-5 5 5 2-2 4 4M15 9h.01" />
                      }
                      @default {
                        <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />
                      }
                    }
                  </svg>
                  {{ kindLabel(item) }}
                </span>
                <p class="title">{{ item.name }}</p>
                <p class="meta">
                  @if (item.type === 'link') {
                    <span>{{ item.host }}</span>
                  } @else {
                    <span>{{ size(item.sizeBytes) }}</span>
                  }
                  <span>{{ item.createdAt | date: 'mediumDate' }}</span>
                  <span class="topic">{{ topicName(item.topicId) }}</span>
                </p>
              </div>
              <div class="row">
                @if (item.type === 'link') {
                  <a appButton variant="secondary" class="open" [href]="item.url" target="_blank" rel="noopener noreferrer">
                    Open <span class="visually-hidden">{{ item.name }} (opens in a new tab)</span>
                  </a>
                } @else if (opens(item)) {
                  <button appButton variant="secondary" type="button" class="open" (click)="openFile(item)">
                    Open <span class="visually-hidden">{{ item.name }} (opens in a new tab)</span>
                  </button>
                } @else {
                  <button appButton variant="secondary" type="button" class="open" (click)="downloadFile(item)">
                    Download <span class="visually-hidden">{{ item.name }}</span>
                  </button>
                }
                <button appButton variant="secondary" type="button" class="go" (click)="goToPost.emit(item.postId)">
                  Go to post <span class="visually-hidden">{{ item.postTitle }}</span>
                </button>
                @if (item.type === 'file') {
                  <button appButton variant="danger-outline" type="button" class="delete-entry" (click)="pending.set(item)">
                    Delete <span class="visually-hidden">{{ item.name }}</span>
                  </button>
                }
              </div>
            </li>
          }
        </ul>
      }
    }

    <app-dialog
      [heading]="pending() ? 'Delete ' + pending()!.name + '?' : ''"
      [open]="pending() !== null"
      (openChange)="dialogChanged($event)"
      [dismissible]="!deleting()"
    >
      <p>This cannot be undone.</p>
      <button appButton dialogAction variant="secondary" type="button" [disabled]="deleting()" (click)="pending.set(null)">
        Cancel
      </button>
      <button appButton dialogAction variant="danger" type="button" class="confirm-file" [disabled]="deleting()" (click)="confirmDelete()">
        {{ deleting() ? 'Deleting…' : 'Delete' }}
      </button>
    </app-dialog>
  `,
  styleUrl: './files-tab.scss',
})
export class FilesTab {
  readonly courseId = input.required<number>();
  /** The id of the post to show on the Posts tab. */
  readonly goToPost = output<number>();

  protected readonly data = inject(WorkspaceData);
  private readonly service = inject(PostService);
  private readonly toasts = inject(ToastService);
  private readonly files = inject(FileActions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly types: readonly { value: FileFilterType; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'pdf', label: 'PDF' },
    { value: 'video', label: 'Video' },
    { value: 'image', label: 'Image' },
    { value: 'document', label: 'Document' },
    { value: 'link', label: 'Link' },
  ];
  protected readonly sorts: readonly { value: FileSortKey; label: string }[] = [
    { value: 'newest', label: 'Newest' },
    { value: 'name', label: 'Name A to Z' },
    { value: 'largest', label: 'Largest' },
  ];

  protected readonly type = signal<FileFilterType>('all');
  private readonly chosenTopic = signal<FileTopicFilter>('all');
  protected readonly text = signal('');
  protected readonly sort = signal<FileSortKey>('newest');
  protected readonly pending = signal<LibraryItem | null>(null);
  protected readonly deleting = signal(false);
  protected readonly size = formatBytes;

  /** A topic that no longer exists falls back to All. */
  protected readonly topic = computed<FileTopicFilter>(() => {
    const chosen = this.chosenTopic();
    return typeof chosen === 'number' && !this.data.topics().some((t) => t.id === chosen)
      ? 'all'
      : chosen;
  });
  protected readonly items = computed(() => toLibraryItems(this.data.posts()));
  protected readonly shown = computed(() =>
    sortFiles(
      filterFiles(this.items(), { type: this.type(), topic: this.topic(), text: this.text() }),
      this.sort(),
    ),
  );

  protected setType(value: string): void {
    this.type.set(value as FileFilterType);
  }

  protected setTopic(value: string): void {
    this.chosenTopic.set(value === 'all' || value === 'none' ? value : Number(value));
  }

  protected setSort(value: string): void {
    this.sort.set(value as FileSortKey);
  }

  protected clear(): void {
    this.type.set('all');
    this.chosenTopic.set('all');
    this.text.set('');
    this.focusLater('#files-search');
  }

  protected kindLabel(item: LibraryItem): string {
    return KIND_LABELS[item.kind];
  }

  protected topicName(topicId: number | null): string {
    return this.data.topics().find((t) => t.id === topicId)?.name ?? 'No topic';
  }

  /** The browser can show these; everything else is sent as a download. */
  protected opens(item: LibraryItem): boolean {
    return item.kind === 'pdf' || item.kind === 'video' || item.kind === 'image';
  }

  protected openFile(item: LibraryItem): void {
    this.run(this.files.open(this.courseId(), item.postId, item.fileId!));
  }

  protected downloadFile(item: LibraryItem): void {
    this.run(this.files.download(this.courseId(), item.postId, item.fileId!));
  }

  private run(action: Observable<void>): void {
    action
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => this.data.refresh() });
  }

  protected dialogChanged(open: boolean): void {
    if (!open) this.pending.set(null);
  }

  protected confirmDelete(): void {
    const item = this.pending();
    if (!item?.fileId || this.deleting()) return;
    const { postId, fileId } = item;

    this.deleting.set(true);
    this.service
      .deleteFile(this.courseId(), postId, fileId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.pending.set(null);
          this.data.dropFile(postId, fileId);
          this.data.refresh();
          this.toasts.show('File deleted');
          this.focusLater('.heading'); // The row and its button are gone.
        },
        error: (err: HttpErrorResponse) => {
          this.deleting.set(false);
          this.pending.set(null);
          this.toasts.show(toApiError(err).message, 'error');
          this.data.refresh();
        },
      });
  }

  private focusLater(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
