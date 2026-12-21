import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../ui/toast/toast.service';
import { Post } from '../post.model';
import { Workspace } from './workspace';

const post = (over: Partial<Post> = {}): Post => ({
  id: 1,
  courseId: 7,
  topicId: null,
  title: 'Week 1 notes',
  body: null,
  createdAt: '2026-12-21T08:00:00Z',
  files: [],
  links: [],
  ...over,
});

describe('Workspace', () => {
  // jsdom has no <dialog> methods, so stub them where missing (same as dialog.spec.ts).
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype;
    proto.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  const base = `${environment.apiUrl}/7`;
  let fixture: ComponentFixture<Workspace>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let toasts: ToastService;

  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const find = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
    el.querySelector(selector) as T;
  const answer = async (posts: Post[]) => {
    http.expectOne(`${base}/topics`).flush([{ id: 3, name: 'Week 1', postCount: 1 }]);
    http.expectOne(`${base}/posts`).flush(posts);
    await settle();
  };
  const type = async (selector: string, value: string) => {
    const input = find<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Workspace);
    fixture.componentRef.setInput('courseId', 7);
    http = TestBed.inject(HttpTestingController);
    toasts = TestBed.inject(ToastService);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('moves between tabs with the arrow keys and keeps the tab in the hash', async () => {
    await answer([]);
    find('#tab-posts').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settle();

    expect(TestBed.inject(Router).url).toContain('#files');
    expect(find('#tab-files').getAttribute('aria-selected')).toBe('true');
    expect(find('#panel-posts').hidden).toBe(true);
  });

  it('shows \"No posts yet\", and an error with Retry', async () => {
    http.expectOne(`${base}/topics`).flush([]);
    http.expectOne(`${base}/posts`).error(new ProgressEvent('error'), { status: 0 });
    await settle();
    find('app-error-banner button').click();
    await settle();
    await answer([]);
    expect(el.textContent).toContain('No posts yet');
  });

  it('filters by topic chip', async () => {
    await answer([post({ id: 1, topicId: 3 }), post({ id: 2 })]);
    const chips = el.querySelectorAll<HTMLButtonElement>('.chip');
    expect(Array.from(chips, (c) => c.textContent?.trim())).toEqual([
      'All (2)',
      'Week 1 (1)',
      'No topic (1)',
    ]);
    chips[1].click();
    await settle();
    expect(el.querySelectorAll('li:not([hidden]) > app-post-card')).toHaveLength(1);
  });

  it('opens the form from New post and hides it on Close', async () => {
    await answer([]);
    expect(find<HTMLFormElement>('app-post-form form').hidden).toBe(true);
    find('.open-form').click();
    await settle();
    expect(find<HTMLFormElement>('app-post-form form').hidden).toBe(false);
    find('.close-form').click();
    await settle();
    expect(find<HTMLFormElement>('app-post-form form').hidden).toBe(true);
  });

  it('keeps the form and toasts when the upload fails', async () => {
    await answer([]);
    expect(find('button.post').disabled).toBe(true);
    await type('#new-title', 'My post');
    find('button.post').click();
    await settle();
    http.expectOne(`${base}/posts`).error(new ProgressEvent('error'), { status: 0 });
    await settle();
    // The quiet re-read after a failure.
    await answer([]);

    expect(find<HTMLInputElement>('#new-title').value).toBe('My post');
    expect(toasts.toasts()[0]).toMatchObject({ kind: 'error' });
  });

  it('Cancel aborts the upload', async () => {
    await answer([]);
    await type('#new-title', 'My post');
    find('button.post').click();
    await settle();
    const upload = http.expectOne(`${base}/posts`);
    expect(find('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('0');
    find('button.cancel').click();
    await settle();

    expect(upload.cancelled).toBe(true);
    await answer([]);
  });

  it('clears the form and toasts \"Post added\" on success', async () => {
    await answer([]);
    await type('#new-title', 'My post');
    find('button.post').click();
    await settle();
    http.expectOne(`${base}/posts`).flush(post({ title: 'My post' }));
    await settle();
    await answer([post({ title: 'My post' })]);

    expect(find<HTMLInputElement>('#new-title').value).toBe('');
    expect(toasts.toasts()[0].message).toBe('Post added');
  });

  it('deletes a post after the confirm dialog', async () => {
    await answer([post()]);
    find('.delete-post').click();
    await settle();
    find('.confirm-delete').click();
    await settle();
    http.expectOne(`${base}/posts/1`).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    await answer([]);

    expect(toasts.toasts()[0].message).toBe('Post deleted');
  });

  describe('Files and links', () => {
    const full = () =>
      post({
        files: [
          {
            id: 'f1',
            name: 'slides.pdf',
            sizeBytes: 2048,
            kind: 'pdf',
            contentType: 'application/pdf',
            url: '/api/courses/7/posts/1/files/f1',
          },
        ],
        links: [{ id: 9, url: 'https://example.com/a', label: 'Reading', host: 'example.com' }],
      });
    const rows = () => el.querySelectorAll('app-files-tab .entry');

    it('lists files and links, and only files can be deleted', async () => {
      await answer([full()]);
      expect(rows()).toHaveLength(2);
      expect(el.textContent).toContain('Showing 2 of 2 files');
      expect(el.querySelectorAll('.delete-entry')).toHaveLength(1);
    });

    it('searches link hosts, and Clear filters brings everything back', async () => {
      await answer([full()]);
      await type('#files-search', 'example.com');
      expect(rows()).toHaveLength(1);
      await type('#files-search', 'nothing like this');
      expect(el.textContent).toContain('No files match these filters.');
      find('.clear').click();
      await settle();
      expect(rows()).toHaveLength(2);
    });

    it('deletes a file after the confirm dialog', async () => {
      await answer([full()]);
      find('.delete-entry').click();
      await settle();
      find('.confirm-file').click();
      await settle();
      http
        .expectOne(`${base}/posts/1/files/f1`)
        .flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      await answer([{ ...full(), files: [] }]);

      expect(toasts.toasts()[0].message).toBe('File deleted');
      expect(rows()).toHaveLength(1);
    });

    it('Go to post switches to the Posts tab', async () => {
      await answer([full()]);
      find('#tab-files').click();
      await settle();
      find('app-files-tab .go').click();
      await settle();
      expect(find('#panel-posts').hidden).toBe(false);
      expect(TestBed.inject(Router).url).toContain('#posts');
    });
  });
});
