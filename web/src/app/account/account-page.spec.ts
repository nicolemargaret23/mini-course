import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { AccountPage } from './account-page';
import { ProfileService } from './profile.service';

describe('AccountPage', () => {
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype;
    proto.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  afterEach(() => localStorage.clear());

  it('saves the name, then deletes the account only with a password', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.login('a@b.com', 'pw').subscribe();
    http.expectOne(`${environment.apiOrigin}/api/auth/login`).flush({ accessToken: 'a', refreshToken: 'r' });

    const url = `${environment.apiOrigin}/api/profile`;
    const profile = { email: 'a@b.com', displayName: null, avatar: null, avatarUrl: null };
    const fixture = TestBed.createComponent(AccountPage);
    const el = fixture.nativeElement as HTMLElement;
    const click = async (selector: string) => {
      (el.querySelector(selector) as HTMLButtonElement).click();
      await fixture.whenStable();
    };
    const type = async (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    http.expectOne(url).flush(profile);
    await fixture.whenStable();

    await type('#display-name', 'Nicole');
    await click('.save');
    const put = http.expectOne(url);
    expect(put.request.body).toEqual({ displayName: 'Nicole', avatar: null });
    put.flush({ ...profile, displayName: 'Nicole' });
    expect(TestBed.inject(ProfileService).name()).toBe('Nicole');

    // Let the buttons re-enable: a click on a disabled button does nothing.
    await fixture.whenStable();

    // Picking a preset only previews it; Save changes sends it.
    await click('button[aria-label="star"]');
    http.expectNone(url);
    await click('.save');
    const picked = http.expectOne(url);
    expect(picked.request.body).toEqual({ displayName: 'Nicole', avatar: 'star' });
    picked.flush({ ...profile, displayName: 'Nicole', avatar: 'star' });
    await fixture.whenStable();

    await click('.ask');
    expect((el.querySelector('.destroy') as HTMLButtonElement).disabled).toBe(true);
    await type('#password', 'pw');
    await click('.destroy');
    const del = http.expectOne(`${url}/delete`);
    expect(del.request.body).toEqual({ password: 'pw' });
    del.flush(null);
    expect(auth.isSignedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    http.verify();
  });
});
