import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast/toast.service';
import { CourseListPage } from './course-list-page';
import { Course } from './course.model';

const rows: Course[] = [
  { id: 1, title: 'Intro to Databases', description: 'SQL Server Express basics' },
  { id: 2, title: 'Web Development', description: null },
  { id: 3, title: 'Network Administration', description: 'Packet Tracer labs' },
];

describe('CourseListPage', () => {
  let fixture: ComponentFixture<CourseListPage>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const titles = () =>
    Array.from(el.querySelectorAll('app-course-card .title')).map((t) => t.textContent?.trim());
  const type = async (selector: string, value: string, event = 'input') => {
    const control = el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
    control.value = value;
    control.dispatchEvent(new Event(event));
    await settle();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CourseListPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CourseListPage);
    el = fixture.nativeElement as HTMLElement;
    await settle();
  });

  afterEach(() => http.verify());

  const respond = async (body: Course[]) => {
    http.expectOne(environment.apiUrl).flush(body);
    await settle();
  };

  it('shows the loading state while fetching', () => {
    expect(el.querySelector('app-loading-state')).toBeTruthy();
    http.expectOne(environment.apiUrl).flush([]);
  });

  it('shows the real courses, newest first by default', async () => {
    await respond(rows);
    expect(titles()).toEqual(['Network Administration', 'Web Development', 'Intro to Databases']);
    expect(el.querySelector('app-loading-state')).toBeNull();
  });

  it('makes each title a link to the detail page', async () => {
    await respond(rows);
    const link = el.querySelector('app-course-card a.title-link') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/courses/3');
  });

  it('shows "No courses yet" with an Add course link when the list is empty', async () => {
    await respond([]);
    expect(el.querySelector('app-empty-state')?.textContent).toContain('No courses yet');
    const add = el.querySelector('app-empty-state a') as HTMLAnchorElement;
    expect(add.textContent).toContain('Add course');
    expect(add.getAttribute('href')).toBe('/courses/new');
  });

  it('shows the error message and retries', async () => {
    const toasts = TestBed.inject(ToastService);
    http.expectOne(environment.apiUrl).error(new ProgressEvent('error'), { status: 0 });
    await settle();
    expect(el.querySelector('app-error-banner')?.textContent).toContain(
      'Cannot reach the server. Is the API running?',
    );
    expect(toasts.toasts().at(-1)?.kind).toBe('error');

    (el.querySelector('app-error-banner button') as HTMLButtonElement).click();
    await settle();
    expect(el.querySelector('app-loading-state')).toBeTruthy();
    await respond(rows);
    expect(titles()).toHaveLength(3);
    expect(el.querySelector('app-error-banner')).toBeNull();
  });

  it('filters by title or description, case-insensitive, and shows the count', async () => {
    await respond(rows);
    await type('#course-search', '  PACKET ');
    expect(titles()).toEqual(['Network Administration']);
    expect(el.querySelector('.count')?.textContent).toContain('Showing 1 of 3 courses');
  });

  it('hides the count when not searching', async () => {
    await respond(rows);
    expect(el.querySelector('.count')).toBeNull();
  });

  it('shows a no-match state and Clear search brings the courses back', async () => {
    await respond(rows);
    await type('#course-search', 'zzz');
    expect(el.querySelector('app-empty-state')?.textContent).toContain(
      'No courses match your search',
    );
    (el.querySelector('app-empty-state button') as HTMLButtonElement).click();
    await settle();
    expect(titles()).toHaveLength(3);
    expect((el.querySelector('#course-search') as HTMLInputElement).value).toBe('');
  });

  it('sorts A to Z and Z to A', async () => {
    await respond(rows);
    await type('#course-sort', 'az', 'change');
    expect(titles()).toEqual(['Intro to Databases', 'Network Administration', 'Web Development']);
    await type('#course-sort', 'za', 'change');
    expect(titles()).toEqual(['Web Development', 'Network Administration', 'Intro to Databases']);
  });

  it('has labelled search and sort controls', async () => {
    await respond(rows);
    expect(el.querySelector('label[for="course-search"]')?.textContent).toContain('Search courses');
    expect(el.querySelector('label[for="course-sort"]')?.textContent).toContain('Sort by');
  });
});
