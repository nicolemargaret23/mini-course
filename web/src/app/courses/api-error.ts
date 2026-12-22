import { HttpErrorResponse } from '@angular/common/http';

export interface ApiError {
  message: string;
  fieldErrors: Record<string, string>;
}

const GENERIC = 'Something went wrong. Please try again.';
const WRONG_LOGIN = 'Wrong email or password.';
const EMAIL_TAKEN = 'That email is already registered.';
const EMAIL_INVALID = 'Enter a valid email address.';

/** Turns a failed HTTP call into text a screen can show. */
export function toApiError(err: HttpErrorResponse): ApiError {
  switch (err.status) {
    case 0:
      return { message: 'Cannot reach the server. Is the API running?', fieldErrors: {} };
    case 401:
      // Only the login endpoint answers 401 for a bad email or password. Any other 401 is handled by the auth interceptor.
      return /\/api\/auth\/login(\?|$)/i.test(err.url ?? '')
        ? { message: WRONG_LOGIN, fieldErrors: {} }
        : { message: GENERIC, fieldErrors: {} };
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
      if (/\/api\/auth\/register(\?|$)/i.test(err.url ?? '')) return registerError(err.error);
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

// POST /api/auth/register 400 (ASP.NET Core Identity API endpoints): { errors: { <IdentityError code>: [message, ...] } }.
// The keys are Identity error codes (DuplicateUserName, InvalidEmail, PasswordTooShort, PasswordRequiresDigit, ...), not field names.
// Mapped here to the form's two fields, "email" and "password". NOT yet checked against a real response (step 22's Swagger
// output is not in the repo); an unknown code falls back to its own message, lower-cased key, like every other 400.
function registerError(body: unknown): ApiError {
  const fieldErrors: Record<string, string> = {};
  const passwordMessages: string[] = [];
  const errors = (body as { errors?: unknown } | null)?.errors;

  if (errors && typeof errors === 'object') {
    for (const [code, value] of Object.entries(errors)) {
      const message = Array.isArray(value) ? value[0] : value;
      if (typeof message !== 'string' || !message) continue;
      if (code === 'DuplicateUserName' || code === 'DuplicateEmail') {
        fieldErrors['email'] = EMAIL_TAKEN;
      } else if (code === 'InvalidEmail' || code === 'InvalidUserName') {
        fieldErrors['email'] = EMAIL_INVALID;
      } else if (code.startsWith('Password')) {
        // Keep every rule the password broke, so the user can fix them in one go.
        passwordMessages.push(message);
      } else {
        fieldErrors[code.charAt(0).toLowerCase() + code.slice(1)] = message;
      }
    }
  }
  if (passwordMessages.length > 0) fieldErrors['password'] = passwordMessages.join(' ');

  const first = fieldErrors['email'] ?? fieldErrors['password'] ?? Object.values(fieldErrors)[0];
  return { message: first ?? GENERIC, fieldErrors };
}
