import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { toApiError } from './api-error';
import { TopicService } from './topic.service';

describe('TopicService', () => {
  const base = `${environment.apiUrl}/7/topics`;
  let service: TopicService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TopicService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list() does GET on /api/courses/{courseId}/topics', () => {
    const rows = [
      { id: 1, name: 'Week 1', postCount: 2 },
      { id: 2, name: 'Week 2', postCount: 0 },
    ];
    let result: unknown;
    service.list(7).subscribe((r) => (result = r));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush(rows);
    expect(result).toEqual(rows);
  });

  it('create() does POST with { name } and returns the new topic', () => {
    let result: unknown;
    service.create(7, 'Week 3').subscribe((r) => (result = r));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Week 3' });
    req.flush({ id: 9, name: 'Week 3', postCount: 0 }, { status: 201, statusText: 'Created' });
    expect(result).toEqual({ id: 9, name: 'Week 3', postCount: 0 });
  });

  it('rename() does PUT on /{topicId} with { name } and completes on 204', () => {
    let done = false;
    service.rename(7, 9, 'Week three').subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${base}/9`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Week three' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('delete() does DELETE on /{topicId} and completes on 204', () => {
    let done = false;
    service.delete(7, 9).subscribe({ complete: () => (done = true) });
    const req = http.expectOne(`${base}/9`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('create() 400 for a duplicate name reaches the caller under the "name" field', () => {
    let error: ReturnType<typeof toApiError> | undefined;
    service.create(7, 'week 1').subscribe({ error: (e) => (error = toApiError(e)) });
    http
      .expectOne(base)
      .flush(
        { errors: { name: ['A topic with that name already exists.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    expect(error).toEqual({
      message: 'A topic with that name already exists.',
      fieldErrors: { name: 'A topic with that name already exists.' },
    });
  });

  it('rename() 400 reaches the caller with the server message', () => {
    let message: string | undefined;
    service.rename(7, 9, 'x').subscribe({ error: (e) => (message = toApiError(e).message) });
    http
      .expectOne(`${base}/9`)
      .flush(
        { errors: { name: ['Name must be 2 to 60 characters.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    expect(message).toBe('Name must be 2 to 60 characters.');
  });

  it('a missing topic and a missing course can be told apart', () => {
    const messages: string[] = [];
    service.delete(7, 99).subscribe({ error: (e) => messages.push(toApiError(e).message) });
    http
      .expectOne(`${base}/99`)
      .flush({ title: 'Topic not found', status: 404 }, { status: 404, statusText: 'Not Found' });

    service.list(7).subscribe({ error: (e) => messages.push(toApiError(e).message) });
    http
      .expectOne(base)
      .flush({ title: 'Course not found', status: 404 }, { status: 404, statusText: 'Not Found' });

    expect(messages).toEqual(['That topic no longer exists.', 'That course no longer exists.']);
  });

  it('reports a network failure as status 0', () => {
    let status: number | undefined;
    service.list(7).subscribe({ error: (e) => (status = e.status) });
    http.expectOne(base).error(new ProgressEvent('error'), { status: 0 });
    expect(status).toBe(0);
  });

  it('uses the course id it is given in every URL', () => {
    service.list(12).subscribe();
    http.expectOne(`${environment.apiUrl}/12/topics`).flush([]);
    service.delete(12, 3).subscribe();
    http
      .expectOne(`${environment.apiUrl}/12/topics/3`)
      .flush(null, { status: 204, statusText: 'No Content' });
  });
});
