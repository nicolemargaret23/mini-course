import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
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
    const rows = [{ id: 1, title: 'Intro', description: null }];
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
    req.flush({ id: 5, title: 'Five', description: null });
  });

  it('create() does POST with the body', () => {
    const input = { title: 'New course', description: 'About it' };
    service.create(input).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    req.flush({ id: 9, ...input }, { status: 201, statusText: 'Created' });
  });

  it('update() does PUT on /{id} with the body', () => {
    const input = { title: 'Renamed', description: null };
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
    service.create({ title: 'ab', description: null }).subscribe({ error: (e) => (body = e.error) });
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

  it('sends exactly one request per call and nothing extra', () => {
    service.delete(4).subscribe();
    http.expectOne(`${base}/4`).flush(null, { status: 204, statusText: 'No Content' });
    http.verify();
  });
});
