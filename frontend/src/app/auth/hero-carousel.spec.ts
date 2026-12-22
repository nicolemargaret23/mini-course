import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeroCarousel, SLIDE_MS } from './hero-carousel';

describe('HeroCarousel', () => {
  let fixture: ComponentFixture<HeroCarousel>;
  const el = () => fixture.nativeElement as HTMLElement;
  const tagline = () => el().querySelector('.tagline')!.textContent!.trim();
  const dots = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.dot'));
  const current = () => dots().findIndex((d) => d.getAttribute('aria-current') === 'true');
  const tick = (ms: number) => {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  };

  const make = (reducedMotion = false) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: reducedMotion && query.includes('prefers-reduced-motion'),
    }));
    fixture = TestBed.createComponent(HeroCarousel);
    fixture.detectChanges();
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts on the first slide with three labelled dots', () => {
    make();
    expect(tagline()).toBe('Every course, in one place.');
    expect(dots().map((d) => d.getAttribute('aria-label'))).toEqual([
      'Slide 1 of 3',
      'Slide 2 of 3',
      'Slide 3 of 3',
    ]);
    expect(current()).toBe(0);
  });

  it('moves to the next slide every 3 seconds and wraps around', () => {
    make();
    tick(SLIDE_MS - 1);
    expect(current()).toBe(0);
    tick(1);
    expect(current()).toBe(1);
    expect(tagline()).toBe('Topics, posts and files, together.');
    tick(SLIDE_MS);
    expect(current()).toBe(2);
    tick(SLIDE_MS);
    expect(current()).toBe(0);
  });

  it('stays put while the pointer is over it and moves again when it leaves', () => {
    make();
    el().dispatchEvent(new Event('mouseenter'));
    tick(SLIDE_MS * 2);
    expect(current()).toBe(0);

    el().dispatchEvent(new Event('mouseleave'));
    tick(SLIDE_MS);
    expect(current()).toBe(1);
  });

  it('stays put while focus is inside it and moves again when focus leaves', () => {
    make();
    dots()[0].dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    tick(SLIDE_MS * 2);
    expect(current()).toBe(0);

    el().dispatchEvent(new FocusEvent('focusout', { relatedTarget: null }));
    tick(SLIDE_MS);
    expect(current()).toBe(1);
  });

  it('keeps pausing when focus only moves from one dot to another', () => {
    make();
    dots()[0].dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    dots()[0].dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: dots()[1] }),
    );
    tick(SLIDE_MS * 2);
    expect(current()).toBe(0);
  });

  it('a dot goes straight to its slide', () => {
    make();
    dots()[2].click();
    fixture.detectChanges();
    expect(current()).toBe(2);
    expect(tagline()).toBe('Private to you, ready when you are.');
  });

  it('with reduced motion it never moves on its own, but the dots still work', () => {
    make(true);
    tick(SLIDE_MS * 5);
    expect(current()).toBe(0);
    dots()[1].click();
    fixture.detectChanges();
    expect(current()).toBe(1);
  });

  it('is silent for screen readers while it rotates, and polite when paused or still', () => {
    make();
    const live = () => el().querySelector('.tagline')!.getAttribute('aria-live');
    expect(live()).toBe('off');

    el().dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(live()).toBe('polite');
  });

  it('is polite from the start with reduced motion', () => {
    make(true);
    expect(el().querySelector('.tagline')!.getAttribute('aria-live')).toBe('polite');
  });

  it('stops its timer when it is destroyed', () => {
    make();
    const clear = vi.spyOn(globalThis, 'clearInterval');
    fixture.destroy();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('starts one timer normally and none with reduced motion', () => {
    const start = vi.spyOn(globalThis, 'setInterval');
    make();
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith(expect.any(Function), SLIDE_MS);
    fixture.destroy();

    start.mockClear();
    make(true);
    expect(start).not.toHaveBeenCalled();
  });
});
