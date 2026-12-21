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
      return { message: notFoundMessage(err.error), fieldErrors: {} };
    case 413:
      // The banner endpoint keeps its own wording (stage 1b); every other upload says "upload".
      return {
        message: /\/banner(\?|$)/.test(err.url ?? '')
          ? 'The photo is too large.'
          : 'That upload is too large.',
        fieldErrors: {},
      };
    case 400: {
      // Also covers the banner, topic and post endpoints: the API puts each message under its field, in lower case:
      // "file" for a photo, "name" for a topic (blank, length, duplicate), "title", "body", "topicId", "links" and "files" for a post.
      // The first field message is the server's message.
      const fieldErrors = readFieldErrors(err.error);
      const first = Object.values(fieldErrors)[0];
      return { message: first ?? GENERIC, fieldErrors };
    }
    default:
      return { message: GENERIC, fieldErrors: {} };
  }
}

// Every 404 means the course is gone, except when the API says which part of the course is missing (ProblemDetails title).
function notFoundMessage(body: unknown): string {
  const title = (body as { title?: unknown } | null)?.title;
  switch (title) {
    case 'Topic not found':
      return 'That topic no longer exists.';
    case 'Post not found':
      return 'That post no longer exists.';
    case 'File not found':
      return 'That file no longer exists.';
    default:
      return 'That course no longer exists.';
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
