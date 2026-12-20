import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast/toast.service';
import { CourseFormPage } from './course-form-page';

@Component({ template: 'list' })
class ListStub {}

describe('CourseFormPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let toasts: ToastService;
  let el: HTMLElement;
  const base = environment.apiUrl;

  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  const input = (id: string) =>
    el.querySelector(`#${id}`) as HTMLInputElement | HTMLTextAreaElement;
  const type = async (id: string, value: string) => {
    const c = input(id);
    c.value = value;
    c.dispatchEvent(new Event('input'));
    await settle();
  };
  const blur = async (id: string) => {
    input(id).dispatchEvent(new Event('blur'));
    await settle();
  };
  const submit = async () => {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await settle();
  };
  const errorText = (id: string) => el.querySelector(`#${id}-error`)?.textContent?.trim() ?? null;
  const saveButton = () => el.querySelector('button[type="submit"]') as HTMLButtonElement;
  const lastToast = () => toasts.toasts().at(-1);

  const open = async (url: string) => {
    await harness.navigateByUrl(url, CourseFormPage);
    el = harness.routeNativeElement as HTMLElement;
    await settle();
  };

  /** Opens an edit URL, waits for the GET the page makes, and answers it. */
  const openEdit = async (id: string, answer: (req: TestRequest) => void) => {
    const opening = harness.navigateByUrl(`/courses/${id}/edit`, CourseFormPage);
    let found: TestRequest[] = [];
    for (let i = 0; i < 50 && found.length === 0; i++) {
      await new Promise((r) => setTimeout(r, 0));
      found = http.match(`${base}/${id}`);
    }
    expect(found).toHaveLength(1);
    answer(found[0]);
    await opening;
    el = harness.routeNativeElement as HTMLElement;
    await settle();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', component: ListStub },
          { path: 'courses/new', component: CourseFormPage },
          { path: 'courses/:id/edit', component: CourseFormPage },
        ]),
      ],
    }).compileComponents();
    harness = await RouterTestingHarness.create();
    http = TestBed.inject(HttpTestingController);
    toasts = TestBed.inject(ToastService);
  });

  afterEach(() => http.verify());

  describe('adding', () => {
    beforeEach(() => open('/courses/new'));

    it('shows an empty form with no messages and a Cancel link to the list', () => {
      expect(el.querySelector('h2')?.textContent).toContain('Add course');
      expect(input('title').value).toBe('');
      expect(errorText('title')).toBeNull();
      expect(el.querySelector('a[href="/"]')?.textContent).toContain('Cancel');
    });

    it('shows a message after the title is touched', async () => {
      await blur('title');
      expect(errorText('title')).toBe('Title is required.');
      expect(input('title').getAttribute('aria-invalid')).toBe('true');
    });

    it('checks title length after trimming', async () => {
      await type('title', '     ');
      await blur('title');
      expect(errorText('title')).toBe('Title is required.');
      await type('title', ' ab ');
      expect(errorText('title')).toBe('Title must be at least 3 characters.');
      await type('title', 'a'.repeat(101));
      expect(errorText('title')).toBe('Title must be 100 characters or fewer.');
      await type('title', 'abc');
      expect(errorText('title')).toBeNull();
    });

    it('limits the description to 500 characters', async () => {
      await type('description', 'a'.repeat(501));
      await blur('description');
      expect(errorText('description')).toBe('Description must be 500 characters or fewer.');
    });

    it('shows every message on submit, sends nothing, and focuses the title', async () => {
      await submit();
      expect(errorText('title')).toBe('Title is required.');
      expect(document.activeElement).toBe(input('title'));
    });

    it('posts the trimmed values, disables Save while saving, then toasts and goes to the list', async () => {
      await type('title', '  Intro to SQL  ');
      await type('description', '   ');
      await submit();

      expect(saveButton().disabled).toBe(true);
      await submit(); // a second submit while saving must not send anything
      const req = http.expectOne(base);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        title: 'Intro to SQL',
        description: null,
        bannerColor: null,
      });
      req.flush(
        {
          id: 9,
          title: 'Intro to SQL',
          description: null,
          bannerColor: null,
          bannerImageUrl: null,
        },
        { status: 201, statusText: 'Created' },
      );
      await settle();

      expect(lastToast()).toMatchObject({ message: 'Course added', kind: 'success' });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('shows server field errors under the matching field and keeps the data', async () => {
      await type('title', 'Valid title');
      await type('description', 'Some text');
      await submit();
      http
        .expectOne(base)
        .flush(
          { errors: { Title: ['Title must be at least 3 characters.'] } },
          { status: 400, statusText: 'Bad Request' },
        );
      await settle();

      expect(errorText('title')).toBe('Title must be at least 3 characters.');
      expect(input('title').value).toBe('Valid title');
      expect(input('description').value).toBe('Some text');
      expect(saveButton().disabled).toBe(false);
      expect(lastToast()?.kind).toBe('error');

      await type('title', 'Valid title again'); // editing clears the server message
      expect(errorText('title')).toBeNull();
    });

    it('shows an error toast on a network error and keeps the form data', async () => {
      await type('title', 'Keep me');
      await submit();
      http.expectOne(base).error(new ProgressEvent('error'), { status: 0 });
      await settle();

      expect(lastToast()).toMatchObject({
        message: 'Cannot reach the server. Is the API running?',
        kind: 'error',
      });
      expect(input('title').value).toBe('Keep me');
      expect(saveButton().disabled).toBe(false);
      expect(TestBed.inject(Router).url).toBe('/courses/new');
    });
  });

  describe('editing', () => {
    it('loads the course by id and prefills the form', async () => {
      await openEdit('7', (req) =>
        req.flush({
          id: 7,
          title: 'Networks',
          description: 'Packet Tracer',
          bannerColor: null,
          bannerImageUrl: null,
        }),
      );

      expect(el.querySelector('h2')?.textContent).toContain('Edit course');
      expect(input('title').value).toBe('Networks');
      expect(input('description').value).toBe('Packet Tracer');
    });

    it('puts the changes, toasts "Changes saved" and goes to the list', async () => {
      await openEdit('7', (req) =>
        req.flush({
          id: 7,
          title: 'Networks',
          description: null,
          bannerColor: null,
          bannerImageUrl: null,
        }),
      );

      await type('title', 'Networks II');
      await submit();
      const req = http.expectOne(`${base}/7`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({
        title: 'Networks II',
        description: null,
        bannerColor: null,
      });
      req.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(lastToast()).toMatchObject({ message: 'Changes saved', kind: 'success' });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('sends the loaded banner colour back so a full-replace PUT does not clear it', async () => {
      await openEdit('7', (req) =>
        req.flush({
          id: 7,
          title: 'Networks',
          description: null,
          bannerColor: 'sage',
          bannerImageUrl: '/uploads/banners/a.png',
        }),
      );

      await type('title', 'Networks II');
      await submit();
      const req = http.expectOne(`${base}/7`);
      expect(req.request.body).toEqual({
        title: 'Networks II',
        description: null,
        bannerColor: 'sage',
      });
      req.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(lastToast()).toMatchObject({ message: 'Changes saved', kind: 'success' });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('shows "That course no longer exists." with a Back link on 404', async () => {
      await openEdit('99999', (req) => req.flush(null, { status: 404, statusText: 'Not Found' }));

      expect(el.textContent).toContain('That course no longer exists.');
      expect(el.querySelector('form')).toBeNull();
      expect(el.querySelector('a[href="/"]')?.textContent).toContain('Back to courses');
      // The banner carries this failure, so there must be no toast as well.
      expect(toasts.toasts()).toHaveLength(0);
    });

    it('shows the banner without a toast when the course vanished before Save', async () => {
      await openEdit('7', (req) =>
        req.flush({
          id: 7,
          title: 'Networks',
          description: null,
          bannerColor: null,
          bannerImageUrl: null,
        }),
      );
      await submit();
      http.expectOne(`${base}/7`).flush(null, { status: 404, statusText: 'Not Found' });
      await settle();

      expect(el.querySelector('app-error-banner')?.textContent).toContain(
        'That course no longer exists.',
      );
      expect(el.querySelector('form')).toBeNull();
      expect(toasts.toasts()).toHaveLength(0);
    });

    it('shows a server error as a toast and keeps the form', async () => {
      await openEdit('7', (req) =>
        req.flush({
          id: 7,
          title: 'Networks',
          description: null,
          bannerColor: null,
          bannerImageUrl: null,
        }),
      );
      await submit();
      http.expectOne(`${base}/7`).flush(null, { status: 500, statusText: 'Server Error' });
      await settle();

      expect(lastToast()).toMatchObject({
        message: 'Something went wrong. Please try again.',
        kind: 'error',
      });
      expect(el.querySelector('form')).toBeTruthy();
      expect(el.querySelector('app-error-banner')).toBeNull();
    });

    it('treats a non-numeric id as not found without calling the API', async () => {
      await open('/courses/abc/edit');
      expect(el.textContent).toContain('That course no longer exists.');
    });

    it('treats an id above the int range as not found without calling the API', async () => {
      await open('/courses/99999999999999999999/edit');
      expect(el.textContent).toContain('That course no longer exists.');
      http.verify();
    });
  });
});
