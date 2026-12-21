import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast/toast.service';
import { CourseDetailPage } from './course-detail-page';

@Component({ template: 'list' })
class ListStub {}

describe('CourseDetailPage', () => {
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

  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let toasts: ToastService;
  let el: HTMLElement;
  const base = environment.apiUrl;

  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };

  /** Opens /courses/:id, waits for the GET the page makes, and answers it. */
  const open = async (id: string, answer?: (req: TestRequest) => void) => {
    const opening = harness.navigateByUrl(`/courses/${id}`, CourseDetailPage);
    if (answer) {
      let found: TestRequest[] = [];
      for (let i = 0; i < 50 && found.length === 0; i++) {
        await new Promise((r) => setTimeout(r, 0));
        found = http.match(`${base}/${id}`);
      }
      expect(found).toHaveLength(1);
      answer(found[0]);
    }
    await opening;
    el = harness.routeNativeElement as HTMLElement;
    await settle();
  };
  const show = (course: { id: number; title: string; description: string | null }) =>
    open(String(course.id), (req) => req.flush(course));

  const dialog = () => el.querySelector('dialog') as HTMLDialogElement;
  const dialogButton = (label: string) =>
    Array.from(dialog().querySelectorAll('button')).find((b) =>
      b.textContent?.trim().startsWith(label),
    ) as HTMLButtonElement;
  const deleteButton = () =>
    Array.from(el.querySelectorAll('.actions button')).find(
      (b) => b.textContent?.trim() === 'Delete',
    ) as HTMLButtonElement;
  const startDelete = async () => {
    deleteButton().click();
    await settle();
    dialogButton('Delete').click();
    await settle();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', component: ListStub },
          { path: 'courses/:id', component: CourseDetailPage },
        ]),
      ],
    }).compileComponents();
    harness = await RouterTestingHarness.create();
    http = TestBed.inject(HttpTestingController);
    toasts = TestBed.inject(ToastService);
  });

  afterEach(() => {
    // The workspace under the card loads topics and posts; it has its own specs.
    http.match((req) => /\/\d+\/(topics|posts)$/.test(req.url));
    http.verify();
  });

  it('shows the loading state while fetching', async () => {
    const opening = harness.navigateByUrl('/courses/7', CourseDetailPage);
    let req: TestRequest[] = [];
    for (let i = 0; i < 50 && req.length === 0; i++) {
      await new Promise((r) => setTimeout(r, 0));
      req = http.match(`${base}/7`);
    }
    harness.detectChanges();
    expect(
      (harness.routeNativeElement as HTMLElement).querySelector('app-loading-state'),
    ).toBeTruthy();
    req[0].flush({ id: 7, title: 'Networks', description: null });
    await opening;
  });

  it('shows the full title and description with line breaks kept', async () => {
    const long = 'T'.repeat(100);
    await show({ id: 7, title: long, description: 'Line one\nLine two' });

    expect(el.querySelector('h2')?.textContent).toBe(long);
    const description = el.querySelector('.description') as HTMLElement;
    expect(description.textContent).toBe('Line one\nLine two');
    expect(el.querySelector('.description.none')).toBeNull();
  });

  it('shows a muted "No description" when the description is empty', async () => {
    await show({ id: 7, title: 'Networks', description: null });
    expect(el.querySelector('.description.none')?.textContent).toContain('No description');
  });

  it('uses the same band tone as the list card for that id', async () => {
    await show({ id: 6, title: 'Networks', description: null });
    expect(el.querySelector('.band .media')?.getAttribute('data-tone')).toBe('2');
  });

  it('shows the course photo in the banner, with an empty alt', async () => {
    await open('6', (req) =>
      req.flush({
        id: 6,
        title: 'Networks',
        description: null,
        bannerColor: 'sky',
        bannerImageUrl: '/uploads/banners/abc.png',
      }),
    );
    const img = el.querySelector('.band img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://localhost:7100/uploads/banners/abc.png');
    expect(img.getAttribute('alt')).toBe('');
  });

  it('shows the chosen colour when there is no photo', async () => {
    await open('6', (req) =>
      req.flush({
        id: 6,
        title: 'Networks',
        description: null,
        bannerColor: 'butter',
        bannerImageUrl: null,
      }),
    );
    expect(el.querySelector('.band img')).toBeNull();
    expect(el.querySelector('.band .media')?.getAttribute('data-color')).toBe('butter');
  });

  it('links to Edit and Back to courses', async () => {
    await show({ id: 7, title: 'Networks', description: null });
    const edit = el.querySelector('.actions a') as HTMLAnchorElement;
    expect(edit.textContent).toContain('Edit');
    expect(edit.getAttribute('href')).toBe('/courses/7/edit');
    const back = el.querySelector('a.back') as HTMLAnchorElement;
    expect(back.textContent).toContain('Back to courses');
    expect(back.getAttribute('href')).toBe('/');
  });

  it('shows "That course no longer exists." with a Back link on 404, and no toast', async () => {
    await open('99999', (req) => req.flush(null, { status: 404, statusText: 'Not Found' }));

    expect(el.querySelector('app-error-banner')?.textContent).toContain(
      'That course no longer exists.',
    );
    expect(el.querySelector('app-error-banner button')).toBeNull();
    expect(el.querySelector('a[href="/"]')?.textContent).toContain('Back to courses');
    expect(toasts.toasts()).toHaveLength(0);
  });

  it('treats a non-numeric id as not found without calling the API', async () => {
    await open('abc');
    expect(el.textContent).toContain('That course no longer exists.');
  });

  // One test per id: the router reuses the component when only the id changes,
  // so a loop inside one test would only check the first id.
  for (const id of ['0', '-3', '1.5', '99999999999999999999']) {
    it(`treats id "${id}" as not found without calling the API`, async () => {
      await open(id);
      expect(el.textContent).toContain('That course no longer exists.');
      expect(el.querySelector('app-error-banner button')).toBeNull();
      http.verify();
    });
  }

  it('shows an error banner with Retry on a network error, and Retry loads the course', async () => {
    await open('7', (req) => req.error(new ProgressEvent('error'), { status: 0 }));

    expect(el.querySelector('app-error-banner')?.textContent).toContain(
      'Cannot reach the server. Is the API running?',
    );
    expect(toasts.toasts()).toHaveLength(0);

    (el.querySelector('app-error-banner button') as HTMLButtonElement).click();
    await settle();
    http.expectOne(`${base}/7`).flush({ id: 7, title: 'Networks', description: null });
    await settle();
    expect(el.querySelector('h2')?.textContent).toBe('Networks');
    expect(el.querySelector('app-error-banner')).toBeNull();
  });

  it('keeps Edit and Delete in a menu that Escape closes', async () => {
    await show({ id: 7, title: 'Networks', description: null });
    const toggle = el.querySelector('.menu-toggle') as HTMLButtonElement;
    const actions = el.querySelector('.actions') as HTMLElement;
    expect(actions.hidden).toBe(true);

    toggle.click();
    await settle();
    expect(actions.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(actions.hidden).toBe(true);
  });

  describe('deleting', () => {
    beforeEach(() => show({ id: 7, title: 'Networks', description: null }));

    it('opens the confirm dialog and Cancel closes it without a request', async () => {
      deleteButton().click();
      await settle();
      expect(dialog().open).toBe(true);
      expect(dialog().querySelector('h2')?.textContent).toContain('Delete Networks?');
      expect(dialog().textContent).toContain('This cannot be undone.');

      dialogButton('Cancel').click();
      await settle();
      expect(dialog().open).toBe(false);
    });

    it('disables both buttons while the request runs', async () => {
      await startDelete();
      expect(dialogButton('Cancel').disabled).toBe(true);
      expect(dialogButton('Deleting').disabled).toBe(true);
      http.expectOne(`${base}/7`).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
    });

    it('on success toasts "Course deleted" and goes to the list', async () => {
      await startDelete();
      const req = http.expectOne(`${base}/7`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(toasts.toasts()).toHaveLength(1);
      expect(toasts.toasts()[0]).toMatchObject({ message: 'Course deleted', kind: 'success' });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('on 404 shows the not-found error toast and goes to the list', async () => {
      await startDelete();
      http.expectOne(`${base}/7`).flush(null, { status: 404, statusText: 'Not Found' });
      await settle();

      expect(toasts.toasts()).toHaveLength(1);
      expect(toasts.toasts()[0]).toMatchObject({
        message: 'That course no longer exists.',
        kind: 'error',
      });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('on a network error stays on the page, closes the dialog and shows one error toast', async () => {
      await startDelete();
      http.expectOne(`${base}/7`).error(new ProgressEvent('error'), { status: 0 });
      await settle();

      expect(dialog().open).toBe(false);
      expect(el.querySelector('h2')?.textContent).toBe('Networks');
      expect(el.querySelector('app-error-banner')).toBeNull();
      expect(toasts.toasts()).toHaveLength(1);
      expect(toasts.toasts()[0]).toMatchObject({
        message: 'Cannot reach the server. Is the API running?',
        kind: 'error',
      });
      expect(TestBed.inject(Router).url).toBe('/courses/7');
      expect(deleteButton().disabled).toBe(false);
    });
  });
});
