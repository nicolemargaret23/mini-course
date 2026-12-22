import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { FileMedia } from './file-media';

describe('FileMedia', () => {
  it('sets src only from a link, retries once, then offers Try again', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(FileMedia);
    fixture.componentRef.setInput('courseId', 7);
    fixture.componentRef.setInput('postId', 1);
    fixture.componentRef.setInput('file', { id: 'f1', name: 'a.png', kind: 'image' });
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    const answer = async (token: string) => {
      http.expectOne(`${environment.apiUrl}/7/posts/1/files/f1/link`).flush({ url: `/file?t=${token}` });
      await fixture.whenStable();
    };
    const fail = async () => {
      el.querySelector('img')!.dispatchEvent(new Event('error'));
      await fixture.whenStable();
    };

    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    await answer('one');
    expect(el.querySelector('img')!.getAttribute('src')).toBe(`${environment.apiOrigin}/file?t=one`);
    await fail();
    await answer('two');
    expect(el.querySelector('img')!.getAttribute('src')).toContain('t=two');
    await fail();
    expect(el.textContent).toContain('Could not load this file.');
    (el.querySelector('.retry') as HTMLButtonElement).click();
    await answer('three');
    expect(el.querySelector('img')!.getAttribute('src')).toContain('t=three');
    http.verify();
  });
});
