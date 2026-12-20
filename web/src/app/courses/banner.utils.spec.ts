import { environment } from '../../environments/environment';
import { BANNER_MAX_BYTES, bannerImageSrc, checkBannerFile } from './banner.utils';

const TOO_LARGE = 'Photo must be 2 MB or smaller.';
const WRONG_TYPE = 'Use a PNG, JPEG or WebP image.';

const file = (type: string, size = 10, name = 'photo') =>
  new File([new Uint8Array(size)], name, { type });

describe('bannerImageSrc', () => {
  it('puts the API origin in front of the /uploads path', () => {
    expect(bannerImageSrc('/uploads/banners/abc.png')).toBe(
      `${environment.apiOrigin}/uploads/banners/abc.png`,
    );
    expect(bannerImageSrc('/uploads/banners/abc.png')).toBe(
      'https://localhost:7100/uploads/banners/abc.png',
    );
  });

  it('gives null when the course has no photo', () => {
    expect(bannerImageSrc(null)).toBeNull();
  });

  it('keeps the path exactly as the API sent it', () => {
    expect(bannerImageSrc('/uploads/banners/3f2a.webp')).toBe(
      `${environment.apiOrigin}/uploads/banners/3f2a.webp`,
    );
  });
});

describe('checkBannerFile', () => {
  it('accepts PNG, JPEG and WebP', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(checkBannerFile(file(type))).toBeNull();
    }
  });

  it('allows exactly 2 MB and rejects one byte more', () => {
    expect(BANNER_MAX_BYTES).toBe(2 * 1024 * 1024);
    expect(checkBannerFile(file('image/png', BANNER_MAX_BYTES))).toBeNull();
    expect(checkBannerFile(file('image/png', BANNER_MAX_BYTES + 1))).toBe(TOO_LARGE);
  });

  it('rejects SVG, GIF, text and PDF with the wrong-type message', () => {
    for (const type of ['image/svg+xml', 'image/gif', 'text/plain', 'application/pdf']) {
      expect(checkBannerFile(file(type))).toBe(WRONG_TYPE);
    }
  });

  it('rejects a file with no type', () => {
    expect(checkBannerFile(file(''))).toBe(WRONG_TYPE);
  });

  it('does not trust the file name, only the type', () => {
    expect(checkBannerFile(file('text/plain', 10, 'looks-like.png'))).toBe(WRONG_TYPE);
    expect(checkBannerFile(file('image/png', 10, 'no-extension'))).toBeNull();
  });

  it('reports size first when a file is both too large and the wrong type, like the API', () => {
    expect(checkBannerFile(file('image/gif', BANNER_MAX_BYTES + 1))).toBe(TOO_LARGE);
  });
});
