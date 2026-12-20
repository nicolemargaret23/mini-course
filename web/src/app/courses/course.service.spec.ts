import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { toApiError } from './api-error';
import { CourseService } from './course.service';

describe('CourseService', () => {
  const base = environment.apiUrl;
  let service: CourseService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CourseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list() does GET on the base URL', () => {
    const rows = [
      { id: 1, title: 'Intro', description: null, bannerColor: null, bannerImageUrl: null },
    ];
    let result: unknown;
    service.list().subscribe((r) => (result = r));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush(rows);
    expect(result).toEqual(rows);
  });

  it('get(5) does GET on /5', () => {
    service.get(5).subscribe();
    const req = http.expectOne(`${base}/5`);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 5, title: 'Five', description: null, bannerColor: null, bannerImageUrl: null });
  });

  it('create() does POST with the body', () => {
    const input = { title: 'New course', description: 'About it', bannerColor: 'sky' };
    service.create(input).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    req.flush({ id: 9, ...input, bannerImageUrl: null }, { status: 201, statusText: 'Created' });
  });

  it('update() does PUT on /{id} with the body', () => {
    const input = { title: 'Renamed', description: null, bannerColor: null };
    service.update(3, input).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(input);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() does DELETE on /{id}', () => {
    service.delete(4).subscribe();
    const req = http.expectOne(`${base}/4`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('passes a 404 from get() through to the caller', () => {
    let status: number | undefined;
    service.get(99999).subscribe({ error: (e) => (status = e.status) });
    http.expectOne(`${base}/99999`).flush(null, { status: 404, statusText: 'Not Found' });
    expect(status).toBe(404);
  });

  it('passes a 400 body from create() through to the caller', () => {
    let body: unknown;
    service
      .create({ title: 'ab', description: null, bannerColor: null })
      .subscribe({ error: (e) => (body = e.error) });
    const problem = { errors: { Title: ['Title must be at least 3 characters.'] } };
    http.expectOne(base).flush(problem, { status: 400, statusText: 'Bad Request' });
    expect(body).toEqual(problem);
  });

  it('reports a network failure as status 0', () => {
    let status: number | undefined;
    service.list().subscribe({ error: (e) => (status = e.status) });
    http.expectOne(base).error(new ProgressEvent('error'), { status: 0 });
    expect(status).toBe(0);
  });

  describe('banner', () => {
    const photo = () => new File([new Uint8Array([1, 2, 3])], 'cover.png', { type: 'image/png' });

    it('uploadBanner() does PUT on /{id}/banner with the file in the "file" field and returns the course', () => {
      const updated = {
        id: 7,
        title: 'Networks',
        description: null,
        bannerColor: 'sage',
        bannerImageUrl: '/uploads/banners/abc.png',
      };
      let result: unknown;
      service.uploadBanner(7, photo()).subscribe((r) => (result = r));

      const req = http.expectOne(`${base}/7/banner`);
      expect(req.request.method).toBe('PUT');
      const body = req.request.body as FormData;
      expect(body).toBeInstanceOf(FormData);
      expect([...body.keys()]).toEqual(['file']);
      const sent = body.get('file') as File;
      expect(sent.name).toBe('cover.png');
      expect(sent.type).toBe('image/png');
      expect(sent.size).toBe(3);
      req.flush(updated);
      expect(result).toEqual(updated);
    });

    it('uploadBanner() leaves the Content-Type header to the browser so the boundary is added', () => {
      service.uploadBanner(7, photo()).subscribe();
      const req = http.expectOne(`${base}/7/banner`);
      expect(req.request.headers.has('Content-Type')).toBe(false);
      req.flush({});
    });

    it('uploadBanner() 400 reaches the caller with the server message', () => {
      let message: string | undefined;
      service
        .uploadBanner(7, photo())
        .subscribe({ error: (e) => (message = toApiError(e).message) });
      http
        .expectOne(`${base}/7/banner`)
        .flush(
          { errors: { file: ['Use a PNG, JPEG or WebP image.'] } },
          { status: 400, statusText: 'Bad Request' },
        );
      expect(message).toBe('Use a PNG, JPEG or WebP image.');
    });

    it('uploadBanner() 413 reaches the caller as "The photo is too large."', () => {
      let message: string | undefined;
      service
        .uploadBanner(7, photo())
        .subscribe({ error: (e) => (message = toApiError(e).message) });
      http
        .expectOne(`${base}/7/banner`)
        .flush(null, { status: 413, statusText: 'Payload Too Large' });
      expect(message).toBe('The photo is too large.');
    });

    it('uploadBanner() 404 reaches the caller', () => {
      let status: number | undefined;
      service.uploadBanner(99999, photo()).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(`${base}/99999/banner`).flush(null, { status: 404, statusText: 'Not Found' });
      expect(status).toBe(404);
    });

    it('removeBanner() does DELETE on /{id}/banner and completes on 204', () => {
      let done = false;
      service.removeBanner(7).subscribe({ complete: () => (done = true) });
      const req = http.expectOne(`${base}/7/banner`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect(done).toBe(true);
    });

    it('removeBanner() 404 reaches the caller', () => {
      let status: number | undefined;
      service.removeBanner(99999).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(`${base}/99999/banner`).flush(null, { status: 404, statusText: 'Not Found' });
      expect(status).toBe(404);
    });
  });

  it('sends exactly one request per call and nothing extra', () => {
    service.delete(4).subscribe();
    http.expectOne(`${base}/4`).flush(null, { status: 204, statusText: 'No Content' });
    http.verify();
  });
});
