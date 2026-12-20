import { HttpErrorResponse } from '@angular/common/http';

export interface ApiError {
  message: string;
  fieldErrors: Record<string, string>;
}

const GENERIC = 'Something went wrong. Please try again.';

/** Turns a failed HTTP call into text a screen can show. */
export function toApiError(err: HttpErrorResponse): ApiError {
  switch (err.status) {
    case 0:
      return { message: 'Cannot reach the server. Is the API running?', fieldErrors: {} };
    case 404:
      return { message: 'That course no longer exists.', fieldErrors: {} };
    case 413:
      return { message: 'The photo is too large.', fieldErrors: {} };
    case 400: {
      // Also covers PUT /api/courses/{id}/banner: the API puts its photo message under "file",
      // e.g. "Photo must be 2 MB or smaller." or "Use a PNG, JPEG or WebP image.", so the first field message is the server's message.
      const fieldErrors = readFieldErrors(err.error);
      const first = Object.values(fieldErrors)[0];
      return { message: first ?? GENERIC, fieldErrors };
    }
    default:
      return { message: GENERIC, fieldErrors: {} };
  }
}

// ProblemDetails: { errors: { Title: ['msg', ...] } }. Keys come back PascalCase.
function readFieldErrors(body: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  const errors = (body as { errors?: unknown } | null)?.errors;
  if (!errors || typeof errors !== 'object') return result;

  for (const [key, value] of Object.entries(errors)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message === 'string' && message) {
      result[key.charAt(0).toLowerCase() + key.slice(1)] = message;
    }
  }
  return result;
}
