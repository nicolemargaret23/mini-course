import { environment } from '../../environments/environment';

/** Same rules and wording as the API (UploadRules.Banner). The API stays the authority. */
export const BANNER_MAX_BYTES = 2 * 1024 * 1024;
export const BANNER_TOO_LARGE_MESSAGE = 'Photo must be 2 MB or smaller.';
export const BANNER_WRONG_TYPE_MESSAGE = 'Use a PNG, JPEG or WebP image.';

const BANNER_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

/** Turns the API's /uploads/... path into a full URL for <img src> or CSS. No photo gives null. */
export function bannerImageSrc(url: string | null): string | null {
  return url ? `${environment.apiOrigin}${url}` : null;
}

/** Checks a picked photo before upload. Returns the message to show, or null when the file is fine. */
export function checkBannerFile(file: File): string | null {
  // Same order as the API: size first, then type.
  if (file.size > BANNER_MAX_BYTES) return BANNER_TOO_LARGE_MESSAGE;
  if (!BANNER_TYPES.includes(file.type)) return BANNER_WRONG_TYPE_MESSAGE;
  return null;
}

/**
 * The six banner colours the API accepts. Each maps to a card tint in styles.scss
 * (lilac, blush, sage, sand are tints 1 to 4; sky and butter are 5 and 6).
 */
export const BANNER_COLORS = [
  { name: 'lilac', label: 'Lilac' },
  { name: 'blush', label: 'Blush' },
  { name: 'sage', label: 'Sage' },
  { name: 'sand', label: 'Sand' },
  { name: 'sky', label: 'Sky' },
  { name: 'butter', label: 'Butter' },
] as const;
