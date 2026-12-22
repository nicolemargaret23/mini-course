import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CourseBanner } from './course-banner';
import { CourseCard } from './course-card';

@Component({
  imports: [CourseBanner],
  template: `<app-course-banner [src]="src()" [color]="color()" [tone]="tone()">
    <span class="badge">A</span>
  </app-course-banner>`,
})
class Host {
  readonly src = signal<string | null>(null);
  readonly color = signal<string | null>(null);
  readonly tone = signal(1);
}

describe('CourseBanner', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const media = () => el.querySelector('.media') as HTMLElement;
    const img = () => el.querySelector('img') as HTMLImageElement | null;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { host: fixture.componentInstance, el, media, img, settle };
  };

  it('shows the photo as decoration: empty alt, no colour needed', async () => {
    const { host, img, settle } = await setup();
    host.src.set('https://localhost:7100/uploads/banners/a.png');
    host.color.set('sky');
    await settle();
    expect(img()?.getAttribute('src')).toBe('https://localhost:7100/uploads/banners/a.png');
    expect(img()?.getAttribute('alt')).toBe('');
  });

  it('with no photo, shows the chosen colour', async () => {
    const { host, img, media, settle } = await setup();
    host.color.set('butter');
    await settle();
    expect(img()).toBeNull();
    expect(media().getAttribute('data-color')).toBe('butter');
  });

  it('with no photo and no colour, falls back to the default tone', async () => {
    const { host, media, settle } = await setup();
    host.tone.set(3);
    await settle();
    expect(media().getAttribute('data-color')).toBeNull();
    expect(media().getAttribute('data-tone')).toBe('3');
  });

  it('ignores a colour name it does not know', async () => {
    const { host, media, settle } = await setup();
    host.color.set('purple');
    await settle();
    expect(media().getAttribute('data-color')).toBeNull();
  });

  it('a photo that cannot load falls back to the colour, and a new photo tries again', async () => {
    const { host, img, media, settle } = await setup();
    host.src.set('https://localhost:7100/uploads/banners/missing.png');
    host.color.set('sage');
    await settle();
    img()!.dispatchEvent(new Event('error'));
    await settle();
    expect(img()).toBeNull();
    expect(media().getAttribute('data-color')).toBe('sage');

    host.src.set('https://localhost:7100/uploads/banners/other.png');
    await settle();
    expect(img()).toBeTruthy();
  });

  it('keeps projected content (the badge) outside the clipped media', async () => {
    const { el } = await setup();
    expect(el.querySelector('app-course-banner > .badge')).toBeTruthy();
    expect(el.querySelector('.media .badge')).toBeNull();
  });
});

describe('CourseCard banner', () => {
  it('passes the photo and colour to its banner', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CourseCard);
    fixture.componentRef.setInput('title', 'Networks');
    fixture.componentRef.setInput('bannerColor', 'sand');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.media')?.getAttribute('data-color')).toBe('sand');

    fixture.componentRef.setInput('bannerImage', 'https://localhost:7100/uploads/banners/a.png');
    await fixture.whenStable();
    expect(el.querySelector('.band img')?.getAttribute('src')).toBe(
      'https://localhost:7100/uploads/banners/a.png',
    );
  });
});
