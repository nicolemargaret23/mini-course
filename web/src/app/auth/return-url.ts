/**
 * The page to open after signing in. Only a path on this site is accepted: it must start with one "/",
 * and "//host", "/\host", backslashes, control characters and the sign-in pages themselves are refused.
 * Anything else becomes "/", so /login?returnUrl=... cannot send someone to another site.
 */
export function safeReturnUrl(value: unknown): string {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return '/';
  if (/^\/(login|register)(?:[/?#]|$)/.test(value)) return '/';
  return value;
}
