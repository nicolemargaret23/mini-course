import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast/toast.service';
import { CourseListPage } from './course-list-page';
import { Course } from './course.model';

const rows: Course[] = [
  {
    id: 1,
    title: 'Intro to Databases',
    description: 'SQL Server Express basics',
    bannerColor: null,
    bannerImageUrl: null,
  },
  { id: 2, title: 'Web Development', description: null, bannerColor: null, bannerImageUrl: null },
  {
    id: 3,
    title: 'Network Administration',
    description: 'Packet Tracer labs',
    bannerColor: null,
    bannerImageUrl: null,
  },
];

describe('CourseListPage', () => {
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
    // The banner carries this failure, so there must be no toast as well.
    expect(toasts.toasts()).toHaveLength(0);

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

  describe('deleting', () => {
    let toasts: ToastService;

    const dialog = () => el.querySelector('dialog') as HTMLDialogElement;
    const dialogButton = (label: string) =>
      Array.from(dialog().querySelectorAll('button')).find((b) =>
        b.textContent?.trim().startsWith(label),
      ) as HTMLButtonElement;
    const cardDeleteButton = (title: string) =>
      el.querySelector(`app-course-card button[aria-label="Delete ${title}"]`) as HTMLButtonElement;
    const ask = async (title: string) => {
      cardDeleteButton(title).click();
      await settle();
    };
    const lastToast = () => toasts.toasts().at(-1);

    beforeEach(async () => {
      toasts = TestBed.inject(ToastService);
      await respond(rows);
    });

    it('opens the confirm dialog for the card that was clicked', async () => {
      expect(dialog().open).toBe(false);
      await ask('Web Development');

      expect(dialog().open).toBe(true);
      expect(dialog().querySelector('h2')?.textContent).toContain('Delete Web Development?');
      expect(dialog().textContent).toContain('This cannot be undone.');
      expect(dialogButton('Cancel')).toBeTruthy();
      expect(dialogButton('Delete').getAttribute('data-variant')).toBe('danger');
    });

    it('Cancel closes the dialog and sends nothing', async () => {
      await ask('Web Development');
      dialogButton('Cancel').click();
      await settle();

      expect(dialog().open).toBe(false);
      expect(titles()).toHaveLength(3);
      expect(toasts.toasts()).toHaveLength(0);
    });

    it('disables both buttons and blocks Esc while the request runs', async () => {
      await ask('Web Development');
      dialogButton('Delete').click();
      await settle();

      expect(dialogButton('Cancel').disabled).toBe(true);
      expect(dialogButton('Deleting').disabled).toBe(true);
      const esc = new Event('cancel', { cancelable: true });
      dialog().dispatchEvent(esc);
      expect(esc.defaultPrevented).toBe(true);
      expect(dialog().open).toBe(true);

      http
        .expectOne(`${environment.apiUrl}/2`)
        .flush(null, { status: 204, statusText: 'No Content' });
      await settle();
    });

    it('on success removes the card, closes the dialog and toasts "Course deleted"', async () => {
      await ask('Web Development');
      dialogButton('Delete').click();
      await settle();

      const req = http.expectOne(`${environment.apiUrl}/2`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(titles()).toEqual(['Network Administration', 'Intro to Databases']);
      expect(dialog().open).toBe(false);
      expect(toasts.toasts()).toHaveLength(1);
      expect(lastToast()).toMatchObject({ message: 'Course deleted', kind: 'success' });
      expect(el.querySelector('app-error-banner')).toBeNull();
      // The Delete button is gone, so focus moves to the page heading instead of the body.
      expect(document.activeElement).toBe(el.querySelector('h2'));
    });

    it('shows the empty state after the last course is deleted', async () => {
      await type('#course-search', 'Intro');
      await ask('Intro to Databases');
      dialogButton('Delete').click();
      await settle();
      http
        .expectOne(`${environment.apiUrl}/1`)
        .flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(titles()).toEqual([]);
      expect(el.querySelector('app-empty-state')?.textContent).toContain(
        'No courses match your search',
      );
    });

    it('on 404 removes the card anyway and shows the not-found message as an error toast', async () => {
      await ask('Web Development');
      dialogButton('Delete').click();
      await settle();
      http
        .expectOne(`${environment.apiUrl}/2`)
        .flush(null, { status: 404, statusText: 'Not Found' });
      await settle();

      expect(titles()).toEqual(['Network Administration', 'Intro to Databases']);
      expect(dialog().open).toBe(false);
      expect(toasts.toasts()).toHaveLength(1);
      expect(lastToast()).toMatchObject({
        message: 'That course no longer exists.',
        kind: 'error',
      });
      expect(el.querySelector('app-error-banner')).toBeNull();
    });

    it('on a network error keeps the card, closes the dialog and shows one error toast', async () => {
      await ask('Web Development');
      dialogButton('Delete').click();
      await settle();
      http.expectOne(`${environment.apiUrl}/2`).error(new ProgressEvent('error'), { status: 0 });
      await settle();

      expect(titles()).toHaveLength(3);
      expect(dialog().open).toBe(false);
      expect(toasts.toasts()).toHaveLength(1);
      expect(lastToast()).toMatchObject({
        message: 'Cannot reach the server. Is the API running?',
        kind: 'error',
      });
      expect(el.querySelector('app-error-banner')).toBeNull();
    });

    it('on a server error keeps the card and shows the generic message', async () => {
      await ask('Web Development');
      dialogButton('Delete').click();
      await settle();
      http
        .expectOne(`${environment.apiUrl}/2`)
        .flush(null, { status: 500, statusText: 'Server Error' });
      await settle();

      expect(titles()).toHaveLength(3);
      expect(dialog().open).toBe(false);
      expect(lastToast()).toMatchObject({
        message: 'Something went wrong. Please try again.',
        kind: 'error',
      });

      // Delete is usable again afterwards.
      await ask('Web Development');
      expect(dialogButton('Delete').disabled).toBe(false);
    });

    // jsdom cannot run CSS animations and Angular skips animate.leave there, so these call the
    // handler directly, the way Angular does in a browser, after a real delete through the UI.
    describe('exit animation', () => {
      type Leave = (event: { target: Element; animationComplete: () => void }, id: number) => void;
      const onLeave = () =>
        (fixture.componentInstance as unknown as { onLeave: Leave }).onLeave.bind(
          fixture.componentInstance,
        );
      const deleteWebDevelopment = async () => {
        await ask('Web Development');
        dialogButton('Delete').click();
        await settle();
        http
          .expectOne(`${environment.apiUrl}/2`)
          .flush(null, { status: 204, statusText: 'No Content' });
        await settle();
      };
      const fakeCard = (animations: { finished: Promise<unknown> }[]) => {
        const target = document.createElement('div');
        (target as unknown as { getAnimations: () => unknown[] }).getAnimations = () =>
          target.classList.contains('card-leave') ? animations : [];
        return target;
      };

      it('plays the exit class on a deleted card and waits for it to finish', async () => {
        await deleteWebDevelopment();
        let finish!: () => void;
        const target = fakeCard([{ finished: new Promise<void>((r) => (finish = r)) }]);
        const animationComplete = vi.fn();

        onLeave()({ target, animationComplete }, 2);
        expect(target.classList.contains('card-leave')).toBe(true);
        await Promise.resolve();
        expect(animationComplete).not.toHaveBeenCalled();

        finish();
        await new Promise((r) => setTimeout(r, 0));
        expect(animationComplete).toHaveBeenCalledTimes(1);
      });

      it('does not animate cards that a search hides', async () => {
        await type('#course-search', 'Packet');
        expect(titles()).toEqual(['Network Administration']);

        const target = fakeCard([{ finished: new Promise<void>(() => undefined) }]);
        const animationComplete = vi.fn();
        onLeave()({ target, animationComplete }, 1);

        expect(target.classList.contains('card-leave')).toBe(false);
        expect(animationComplete).toHaveBeenCalledTimes(1);
      });
    });
  });
});
