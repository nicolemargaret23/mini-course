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
import { CourseFormPage } from './course-form-page';
import { Course } from './course.model';

@Component({ template: 'list' })
class ListStub {}

const base = environment.apiUrl;
const course = (over: Partial<Course> = {}): Course => ({
  id: 9,
  title: 'Intro to SQL',
  description: null,
  bannerColor: null,
  bannerImageUrl: null,
  ...over,
});
const png = (size = 100, name = 'cover.png', type = 'image/png') =>
  new File([new Uint8Array(size)], name, { type });

describe('CourseFormPage banner', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let toasts: ToastService;
  let el: HTMLElement;
  let made: string[];
  let revoked: string[];

  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  const preview = () => el.querySelector('.preview') as HTMLElement;
  const previewImg = () => preview().querySelector('img') as HTMLImageElement | null;
  const radios = () => Array.from(el.querySelectorAll('input[type="radio"]')) as HTMLInputElement[];
  const swatch = async (name: string) => {
    const radio = radios().find((r) => r.value === name)!;
    radio.checked = true;
    radio.dispatchEvent(new Event('change'));
    await settle();
  };
  const buttonByText = (text: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text) as
      HTMLButtonElement | undefined;
  const pickFile = async (file: File) => {
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle();
  };
  const title = async (value: string) => {
    const t = el.querySelector('#title') as HTMLInputElement;
    t.value = value;
    t.dispatchEvent(new Event('input'));
    await settle();
  };
  const submit = async () => {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await settle();
  };
  const lastToast = () => toasts.toasts().at(-1);

  const openNew = async () => {
    await harness.navigateByUrl('/courses/new', CourseFormPage);
    el = harness.routeNativeElement as HTMLElement;
    await settle();
  };
  const openEdit = async (id: number, answer: Course) => {
    const opening = harness.navigateByUrl(`/courses/${id}/edit`, CourseFormPage);
    let found: TestRequest[] = [];
    for (let i = 0; i < 50 && found.length === 0; i++) {
      await new Promise((r) => setTimeout(r, 0));
      found = http.match(`${base}/${id}`);
    }
    expect(found).toHaveLength(1);
    found[0].flush(answer);
    await opening;
    el = harness.routeNativeElement as HTMLElement;
    await settle();
  };

  beforeEach(async () => {
    made = [];
    revoked = [];
    URL.createObjectURL = vi.fn(() => {
      const url = `blob:preview-${made.length + 1}`;
      made.push(url);
      return url;
    });
    URL.revokeObjectURL = vi.fn((url: string) => {
      revoked.push(url);
    });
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

  describe('the banner section', () => {
    beforeEach(() => openNew());

    it('has a preview, six labelled colour radios in a named group, and the photo buttons', () => {
      expect(el.querySelector('#banner-heading')?.textContent).toContain('Banner');
      expect(preview()).toBeTruthy();
      expect(el.querySelector('fieldset legend')?.textContent).toContain('Banner colour');
      expect(radios().map((r) => r.value)).toEqual([
        'lilac',
        'blush',
        'sage',
        'sand',
        'sky',
        'butter',
      ]);
      expect(radios().every((r) => r.name === 'bannerColor')).toBe(true);
      const names = Array.from(el.querySelectorAll('.swatch-name')).map((n) => n.textContent);
      expect(names).toEqual(['Lilac', 'Blush', 'Sage', 'Sand', 'Sky', 'Butter']);
      expect(buttonByText('Upload photo')).toBeTruthy();
      expect(buttonByText('Remove photo')).toBeUndefined();
      expect((el.querySelector('input[type="file"]') as HTMLInputElement).accept).toBe(
        'image/png,image/jpeg,image/webp',
      );
    });

    it('a chosen colour is selected and shown live in the preview', async () => {
      await swatch('sky');
      expect(radios().find((r) => r.value === 'sky')!.checked).toBe(true);
      expect(preview().querySelector('.media')?.getAttribute('data-color')).toBe('sky');
      await swatch('butter');
      expect(preview().querySelector('.media')?.getAttribute('data-color')).toBe('butter');
    });

    it('Clear colour appears once a colour is chosen and goes back to the default', async () => {
      expect(buttonByText('Clear colour')).toBeUndefined();
      await swatch('sage');
      buttonByText('Clear colour')!.click();
      await settle();
      expect(radios().some((r) => r.checked)).toBe(false);
      expect(preview().querySelector('.media')?.getAttribute('data-color')).toBeNull();
      expect(buttonByText('Clear colour')).toBeUndefined();
    });

    it('a chosen photo shows in the preview with its file name and a Remove photo button', async () => {
      await pickFile(png(100, 'my-cover.png'));
      expect(previewImg()?.getAttribute('src')).toBe('blob:preview-1');
      expect(previewImg()?.getAttribute('alt')).toBe('');
      expect(el.querySelector('.file-name')?.textContent).toContain('my-cover.png');
      expect(buttonByText('Remove photo')).toBeTruthy();
    });

    it('a photo over 2 MB is refused with a message and no preview', async () => {
      await pickFile(png(2 * 1024 * 1024 + 1));
      expect(el.querySelector('#banner-error')?.textContent).toContain(
        'Photo must be 2 MB or smaller.',
      );
      expect(previewImg()).toBeNull();
      expect(el.querySelector('.file-name')).toBeNull();
      expect(made).toHaveLength(0);
    });

    it('a file of the wrong type is refused with a message', async () => {
      await pickFile(png(100, 'logo.svg', 'image/svg+xml'));
      expect(el.querySelector('#banner-error')?.textContent).toContain(
        'Use a PNG, JPEG or WebP image.',
      );
      expect(previewImg()).toBeNull();
    });

    it('a good photo after a bad one clears the message and keeps the earlier photo on a bad pick', async () => {
      await pickFile(png(100, 'first.png'));
      await pickFile(png(100, 'bad.gif', 'image/gif'));
      expect(el.querySelector('#banner-error')).toBeTruthy();
      expect(el.querySelector('.file-name')?.textContent).toContain('first.png');
      await pickFile(png(100, 'second.png'));
      expect(el.querySelector('#banner-error')).toBeNull();
      expect(el.querySelector('.file-name')?.textContent).toContain('second.png');
    });

    it('revokes the preview URL when the photo is replaced, removed, or the page closes', async () => {
      await pickFile(png(100, 'one.png'));
      await pickFile(png(100, 'two.png'));
      expect(revoked).toEqual(['blob:preview-1']);

      buttonByText('Remove photo')!.click();
      await settle();
      expect(revoked).toEqual(['blob:preview-1', 'blob:preview-2']);
      expect(previewImg()).toBeNull();

      await pickFile(png(100, 'three.png'));
      await harness.navigateByUrl('/');
      expect(revoked).toContain('blob:preview-3');
    });
  });

  describe('saving a new course', () => {
    beforeEach(() => openNew());

    it('sends the colour with the course JSON, then uploads the photo, then toasts and goes to the list', async () => {
      await title('Intro to SQL');
      await swatch('sand');
      const photo = png(100, 'cover.png');
      await pickFile(photo);
      await submit();

      const create = http.expectOne(base);
      expect(create.request.method).toBe('POST');
      expect(create.request.body).toEqual({
        title: 'Intro to SQL',
        description: null,
        bannerColor: 'sand',
      });
      create.flush(course({ bannerColor: 'sand' }), { status: 201, statusText: 'Created' });
      await settle();

      const upload = http.expectOne(`${base}/9/banner`);
      expect(upload.request.method).toBe('PUT');
      expect((upload.request.body as FormData).get('file')).toBe(photo);
      expect(toasts.toasts()).toHaveLength(0); // not yet: the upload is still running
      upload.flush(course({ bannerImageUrl: '/uploads/banners/x.png' }));
      await settle();

      expect(lastToast()).toMatchObject({ message: 'Course added', kind: 'success' });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('does not call the banner endpoints when no photo was chosen', async () => {
      await title('Intro to SQL');
      await submit();
      http.expectOne(base).flush(course(), { status: 201, statusText: 'Created' });
      await settle();
      expect(lastToast()?.message).toBe('Course added');
    });

    it('if the upload fails, the course stays saved: error toast, then its edit page', async () => {
      await title('Intro to SQL');
      await pickFile(png());
      await submit();
      http.expectOne(base).flush(course(), { status: 201, statusText: 'Created' });
      await settle();
      http
        .expectOne(`${base}/9/banner`)
        .flush({ title: 'Bad file', status: 400 }, { status: 400, statusText: 'Bad Request' });
      await settle();

      expect(lastToast()).toMatchObject({
        message: 'Course saved, but the photo could not be uploaded. Try again.',
        kind: 'error',
      });
      // The edit page for course 9 now loads it.
      const get = await waitFor(`${base}/9`);
      get.flush(course());
      await settle();
      expect(TestBed.inject(Router).url).toBe('/courses/9/edit');
    });

    it('disables Save, the swatches and the photo buttons while saving', async () => {
      await title('Intro to SQL');
      await pickFile(png());
      await submit();
      expect((el.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(true);
      expect(radios().every((r) => r.disabled)).toBe(true);
      expect(buttonByText('Upload photo')!.disabled).toBe(true);
      expect(buttonByText('Remove photo')!.disabled).toBe(true);
      http.expectOne(base).flush(course(), { status: 201, statusText: 'Created' });
      http.expectOne(`${base}/9/banner`).flush(course());
      await settle();
    });
  });

  describe('editing a course that has a banner', () => {
    const saved = course({
      id: 7,
      bannerColor: 'lilac',
      bannerImageUrl: '/uploads/banners/abc.png',
    });

    it('shows the saved colour and photo in the preview', async () => {
      await openEdit(7, saved);
      expect(radios().find((r) => r.value === 'lilac')!.checked).toBe(true);
      expect(previewImg()?.getAttribute('src')).toBe(
        `${environment.apiOrigin}/uploads/banners/abc.png`,
      );
      expect(buttonByText('Remove photo')).toBeTruthy();
      expect(el.querySelector('.file-name')).toBeNull();
    });

    it('Remove photo, then Save: the course JSON is sent first, then DELETE banner', async () => {
      await openEdit(7, saved);
      buttonByText('Remove photo')!.click();
      await settle();
      expect(previewImg()).toBeNull();
      expect(preview().querySelector('.media')?.getAttribute('data-color')).toBe('lilac');

      await submit();
      const put = http.expectOne(`${base}/7`);
      expect(put.request.method).toBe('PUT');
      expect(put.request.body.bannerColor).toBe('lilac');
      put.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      const del = http.expectOne(`${base}/7/banner`);
      expect(del.request.method).toBe('DELETE');
      del.flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      expect(lastToast()).toMatchObject({ message: 'Changes saved', kind: 'success' });
      expect(TestBed.inject(Router).url).toBe('/');
    });

    it('a new photo replaces the saved one: PUT course, then upload', async () => {
      await openEdit(7, saved);
      await pickFile(png(100, 'new.png'));
      expect(previewImg()?.getAttribute('src')).toBe('blob:preview-1');
      await submit();
      http.expectOne(`${base}/7`).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      http.expectOne(`${base}/7/banner`).flush(course({ id: 7 }));
      await settle();
      expect(lastToast()?.message).toBe('Changes saved');
    });

    it('if the upload fails while editing, it stays on the form, keeps the photo, and Save works again', async () => {
      await openEdit(7, saved);
      await pickFile(png(100, 'new.png'));
      await submit();
      http.expectOne(`${base}/7`).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      http.expectOne(`${base}/7/banner`).error(new ProgressEvent('error'), { status: 0 });
      await settle();

      expect(lastToast()).toMatchObject({
        message: 'Course saved, but the photo could not be uploaded. Try again.',
        kind: 'error',
      });
      expect(TestBed.inject(Router).url).toBe('/courses/7/edit');
      expect((el.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false);
      expect(el.querySelector('.file-name')?.textContent).toContain('new.png');
    });

    it('saving without touching the photo sends no banner request', async () => {
      await openEdit(7, saved);
      await submit();
      http.expectOne(`${base}/7`).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      expect(lastToast()?.message).toBe('Changes saved');
    });
  });

  async function waitFor(url: string): Promise<TestRequest> {
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 0));
      const found = http.match(url);
      if (found.length) return found[0];
    }
    throw new Error(`No request for ${url}`);
  }
});
