import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../ui/toast/toast.service';
import { FileActions, POPUP_BLOCKED_MESSAGE } from './file-actions.service';

describe('FileActions', () => {
  let actions: FileActions;
  let http: HttpTestingController;
  const signed = { url: '/api/courses/7/posts/1/files/f1?t=abc' };
  const full = environment.apiOrigin + signed.url;
  const fakeTab = () => ({ opener: {}, document: { title: '' }, location: { replace: vi.fn() }, close: vi.fn() });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    actions = TestBed.inject(FileActions);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('opens the tab before asking for the link, then sends it there', () => {
    const tab = fakeTab();
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const action = actions.open(7, 1, 'f1');
    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(tab.opener).toBeNull();
    action.subscribe();
    http.expectOne(`${environment.apiUrl}/7/posts/1/files/f1/link`).flush(signed);
    expect(tab.location.replace).toHaveBeenCalledWith(full);
    expect(tab.close).not.toHaveBeenCalled();
  });

  it('closes the tab and says why when the file is gone', () => {
    const tab = fakeTab();
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    actions.open(7, 1, 'f1').subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/7/posts/1/files/f1/link`).flush({ title: 'File not found' }, { status: 404, statusText: 'Not Found' });
    expect(tab.close).toHaveBeenCalled();
    expect(TestBed.inject(ToastService).toasts()[0].message).toBe('That file no longer exists.');
  });

  it('asks for nothing when the tab is blocked', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    actions.open(7, 1, 'f1').subscribe();
    http.expectNone(`${environment.apiUrl}/7/posts/1/files/f1/link`);
    expect(TestBed.inject(ToastService).toasts()[0].message).toBe(POPUP_BLOCKED_MESSAGE);
  });

  it('gets a new link for every download and adds download=true with &', () => {
    const hrefs: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      hrefs.push(this.href);
    });
    for (let i = 0; i < 2; i++) {
      actions.download(7, 1, 'f1').subscribe();
      http.expectOne(`${environment.apiUrl}/7/posts/1/files/f1/link`).flush(signed);
    }
    expect(hrefs).toEqual([`${full}&download=true`, `${full}&download=true`]);
  });
});
