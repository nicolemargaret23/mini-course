import { HttpEventType, HttpHeaders, provideHttpClient, HttpResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { toApiError } from './api-error';
import { Post, PostCreateInput, PostUploadEvent } from './post.model';
import { PostService } from './post.service';

const post = (over: Partial<Post> = {}): Post => ({
  id: 5,
  courseId: 7,
  topicId: null,
  title: 'Week 1 notes',
  body: null,
  createdAt: '2026-12-21T08:00:00Z',
  files: [],
  links: [],
  ...over,
});

const pdf = (name = 'notes.pdf', size = 3) =>
  new File([new Uint8Array(size)], name, { type: 'application/pdf' });

describe('PostService', () => {
  const base = `${environment.apiUrl}/7/posts`;
  let service: PostService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PostService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list() does GET on /api/courses/{courseId}/posts', () => {
    const rows = [post({ id: 6 }), post({ id: 5 })];
    let result: unknown;
    service.list(7).subscribe((r) => (result = r));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush(rows);
    expect(result).toEqual(rows);
  });

  describe('create()', () => {
    const input = (over: Partial<PostCreateInput> = {}): PostCreateInput => ({
      title: 'Week 1 notes',
      body: 'Read chapter 1.',
      topicId: 3,
      links: [{ url: 'https://example.com/a', label: 'Reading' }],
      files: [pdf('notes.pdf'), pdf('more.pdf')],
      ...over,
    });

    it('does POST with multipart fields title, body, topicId, links (JSON) and files', () => {
      service.create(7, input()).subscribe();
      const req = http.expectOne(base);
      expect(req.request.method).toBe('POST');
      const body = req.request.body as FormData;
      expect(body).toBeInstanceOf(FormData);
      expect(body.get('title')).toBe('Week 1 notes');
      expect(body.get('body')).toBe('Read chapter 1.');
      expect(body.get('topicId')).toBe('3');
      expect(JSON.parse(body.get('links') as string)).toEqual([
        { url: 'https://example.com/a', label: 'Reading' },
      ]);
      const files = body.getAll('files') as File[];
      expect(files.map((f) => f.name)).toEqual(['notes.pdf', 'more.pdf']);
      expect(files[0].size).toBe(3);
      req.flush(post(), { status: 201, statusText: 'Created' });
    });

    it('leaves out body, topicId and links when there are none, and sends no files field for no files', () => {
      service.create(7, input({ body: null, topicId: null, links: [], files: [] })).subscribe();
      const req = http.expectOne(base);
      const body = req.request.body as FormData;
      expect([...body.keys()]).toEqual(['title']);
      req.flush(post(), { status: 201, statusText: 'Created' });
    });

    it('does not set Content-Type, so the browser adds the multipart boundary', () => {
      service.create(7, input()).subscribe();
      const req = http.expectOne(base);
      expect(req.request.headers.has('Content-Type')).toBe(false);
      req.flush(post(), { status: 201, statusText: 'Created' });
    });

    it('asks for progress events', () => {
      service.create(7, input()).subscribe();
      const req = http.expectOne(base);
      expect(req.request.reportProgress).toBe(true);
      req.flush(post(), { status: 201, statusText: 'Created' });
    });

    it('emits progress events, then the final post, then completes', () => {
      const events: PostUploadEvent[] = [];
      let done = false;
      service.create(7, input()).subscribe({
        next: (e) => events.push(e),
        complete: () => (done = true),
      });
      const req = http.expectOne(base);

      req.event({ type: HttpEventType.Sent });
      req.event({ type: HttpEventType.UploadProgress, loaded: 250, total: 1000 });
      req.event({ type: HttpEventType.UploadProgress, loaded: 1000, total: 1000 });
      req.event({
        type: HttpEventType.ResponseHeader,
        status: 201,
        statusText: 'Created',
        headers: new HttpHeaders(),
      } as never);
      const created = post({ id: 11, files: [] });
      // flush() sends the final response and completes the stream, like a real request.
      req.flush(created, { status: 201, statusText: 'Created' });

      expect(events).toEqual([
        { kind: 'progress', loaded: 250, total: 1000, percent: 25 },
        { kind: 'progress', loaded: 1000, total: 1000, percent: 100 },
        { kind: 'done', post: created },
      ]);
      expect(done).toBe(true);
    });

    it('gives a null percent when the browser does not know the total', () => {
      const events: PostUploadEvent[] = [];
      service.create(7, input()).subscribe((e) => events.push(e));
      const req = http.expectOne(base);
      req.event({ type: HttpEventType.UploadProgress, loaded: 500 });
      expect(events).toEqual([{ kind: 'progress', loaded: 500, total: null, percent: null }]);
      req.flush(post(), { status: 201, statusText: 'Created' });
    });

    it('a plain flush() still ends with the done event', () => {
      const events: PostUploadEvent[] = [];
      service.create(7, input()).subscribe((e) => events.push(e));
      http.expectOne(base).flush(post({ id: 12 }), { status: 201, statusText: 'Created' });
      expect(events).toEqual([{ kind: 'done', post: post({ id: 12 }) }]);
    });

    it('unsubscribing cancels the request', () => {
      const sub = service.create(7, input()).subscribe();
      const req = http.expectOne(base);
      expect(req.cancelled).toBe(false);
      sub.unsubscribe();
      expect(req.cancelled).toBe(true);
    });

    it('400 reaches the caller with the server message', () => {
      let message: string | undefined;
      service.create(7, input()).subscribe({ error: (e) => (message = toApiError(e).message) });
      http
        .expectOne(base)
        .flush(
          { errors: { title: ['Title must be at least 3 characters.'] } },
          { status: 400, statusText: 'Bad Request' },
        );
      expect(message).toBe('Title must be at least 3 characters.');
    });

    it('413 reaches the caller as "That upload is too large."', () => {
      let message: string | undefined;
      service.create(7, input()).subscribe({ error: (e) => (message = toApiError(e).message) });
      http.expectOne(base).flush(null, { status: 413, statusText: 'Payload Too Large' });
      expect(message).toBe('That upload is too large.');
    });

    it('404 for a missing course reaches the caller', () => {
      let message: string | undefined;
      service.create(7, input()).subscribe({ error: (e) => (message = toApiError(e).message) });
      http
        .expectOne(base)
        .flush(
          { title: 'Course not found', status: 404 },
          { status: 404, statusText: 'Not Found' },
        );
      expect(message).toBe('That course no longer exists.');
    });

    it('a dropped connection reaches the caller as status 0', () => {
      let status: number | undefined;
      service.create(7, input()).subscribe({ error: (e) => (status = e.status) });
      http.expectOne(base).error(new ProgressEvent('error'), { status: 0 });
      expect(status).toBe(0);
    });
  });

  describe('update()', () => {
    it('does PUT on /{postId} with JSON title, body, topicId and links', () => {
      let done = false;
      service
        .update(7, 5, {
          title: 'Renamed',
          body: null,
          topicId: null,
          links: [{ url: 'https://example.com', label: null }],
        })
        .subscribe({ complete: () => (done = true) });
      const req = http.expectOne(`${base}/5`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({
        title: 'Renamed',
        body: null,
        topicId: null,
        links: [{ url: 'https://example.com', label: null }],
      });
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect(done).toBe(true);
    });

    it('always sends links, even an empty list, because leaving them out removes them', () => {
      service.update(7, 5, { title: 'Same', body: 'Text', topicId: 3, links: [] }).subscribe();
      const req = http.expectOne(`${base}/5`);
      expect(req.request.body).toEqual({ title: 'Same', body: 'Text', topicId: 3, links: [] });
      req.flush(null, { status: 204, statusText: 'No Content' });
    });

    it('400 for a bad link reaches the caller under "links"', () => {
      let fieldErrors: Record<string, string> | undefined;
      service
        .update(7, 5, { title: 'Same', body: null, topicId: null, links: [{ url: 'ftp://x' }] })
        .subscribe({ error: (e) => (fieldErrors = toApiError(e).fieldErrors) });
      http
        .expectOne(`${base}/5`)
        .flush(
          { errors: { links: ['Link 1 (ftp://x): Only http and https links are allowed.'] } },
          { status: 400, statusText: 'Bad Request' },
        );
      expect(fieldErrors).toEqual({
        links: 'Link 1 (ftp://x): Only http and https links are allowed.',
      });
    });

    it('404 for a missing post reaches the caller as "That post no longer exists."', () => {
      let message: string | undefined;
      service
        .update(7, 99, { title: 'Same', body: null, topicId: null, links: [] })
        .subscribe({ error: (e) => (message = toApiError(e).message) });
      http
        .expectOne(`${base}/99`)
        .flush({ title: 'Post not found', status: 404 }, { status: 404, statusText: 'Not Found' });
      expect(message).toBe('That post no longer exists.');
    });
  });

  it('delete() does DELETE on /{postId} and completes on 204', () => {
    let done = false;
    service.delete(7, 5).subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${base}/5`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('delete() 404 reaches the caller', () => {
    let status: number | undefined;
    service.delete(7, 99).subscribe({ error: (e) => (status = e.status) });
    http.expectOne(`${base}/99`).flush(null, { status: 404, statusText: 'Not Found' });
    expect(status).toBe(404);
  });

  it('deleteFile() does DELETE on /{postId}/files/{fileId} and completes on 204', () => {
    const fileId = '3f2b8c1e-9d4a-4e6b-8a57-0c1d2e3f4a5b';
    let done = false;
    service.deleteFile(7, 5, fileId).subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${base}/5/files/${fileId}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('deleteFile() 404 for a missing file reaches the caller as "That file no longer exists."', () => {
    const fileId = '3f2b8c1e-9d4a-4e6b-8a57-0c1d2e3f4a5b';
    let message: string | undefined;
    service.deleteFile(7, 5, fileId).subscribe({ error: (e) => (message = toApiError(e).message) });
    http
      .expectOne(`${base}/5/files/${fileId}`)
      .flush({ title: 'File not found', status: 404 }, { status: 404, statusText: 'Not Found' });
    expect(message).toBe('That file no longer exists.');
  });

  it('reports a network failure on list() as status 0', () => {
    let status: number | undefined;
    service.list(7).subscribe({ error: (e) => (status = e.status) });
    http.expectOne(base).error(new ProgressEvent('error'), { status: 0 });
    expect(status).toBe(0);
  });

  describe('fileLink()', () => {
    const fileId = '3f2b8c1e-9d4a-4e6b-8a57-0c1d2e3f4a5b';
    const path = `/api/courses/7/posts/5/files/${fileId}`;

    it('does POST on /{postId}/files/{fileId}/link and returns the signed link as a full URL', () => {
      let result: string | undefined;
      service.fileLink(7, 5, fileId).subscribe((url) => (result = url));
      const req = http.expectOne(`${base}/5/files/${fileId}/link`);
      expect(req.request.method).toBe('POST');
      req.flush({ url: `${path}?t=abc%2Bdef` });
      expect(result).toBe(`${environment.apiOrigin}${path}?t=abc%2Bdef`);
    });

    it('a 404 for a file that is gone reaches the caller as the file-gone message', () => {
      let message: string | undefined;
      service.fileLink(7, 5, fileId).subscribe({ error: (e) => (message = toApiError(e).message) });
      http
        .expectOne(`${base}/5/files/${fileId}/link`)
        .flush({ title: 'File not found', status: 404 }, { status: 404, statusText: 'Not Found' });
      expect(message).toBe('That file no longer exists.');
    });
  });
});
