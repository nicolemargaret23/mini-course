import { HttpErrorResponse } from '@angular/common/http';
import { toApiError } from './api-error';

const fail = (status: number, error?: unknown) => new HttpErrorResponse({ status, error });

describe('toApiError', () => {
  it('status 0 means the server is unreachable', () => {
    expect(toApiError(fail(0))).toEqual({
      message: 'Cannot reach the server. Is the API running?',
      fieldErrors: {},
    });
  });

  it('404 means the course is gone', () => {
    expect(toApiError(fail(404))).toEqual({
      message: 'That course no longer exists.',
      fieldErrors: {},
    });
  });

  it('400 maps ProblemDetails errors to lower-cased field names', () => {
    const result = toApiError(
      fail(400, {
        title: 'One or more validation errors occurred.',
        errors: {
          Title: ['Title must be at least 3 characters.', 'Another'],
          Description: ['Description must be 500 characters or fewer.'],
        },
      }),
    );
    expect(result.fieldErrors).toEqual({
      title: 'Title must be at least 3 characters.',
      description: 'Description must be 500 characters or fewer.',
    });
    expect(result.message).toBe('Title must be at least 3 characters.');
  });

  it('400 without an errors object falls back to the generic message', () => {
    expect(toApiError(fail(400, 'nope'))).toEqual({
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    });
  });

  it('413 means the upload is too large', () => {
    expect(toApiError(fail(413))).toEqual({
      message: 'That upload is too large.',
      fieldErrors: {},
    });
  });

  it('413 from a post upload says "That upload is too large."', () => {
    const err = new HttpErrorResponse({
      status: 413,
      url: 'https://localhost:7100/api/courses/7/posts',
    });
    expect(toApiError(err)).toEqual({ message: 'That upload is too large.', fieldErrors: {} });
  });

  it('413 from the banner endpoint keeps the stage 1b wording', () => {
    for (const url of [
      'https://localhost:7100/api/courses/7/banner',
      'https://localhost:7100/api/courses/7/banner?x=1',
    ]) {
      expect(toApiError(new HttpErrorResponse({ status: 413, url }))).toEqual({
        message: 'The photo is too large.',
        fieldErrors: {},
      });
    }
  });

  it('404 names the topic, post or file when the API says which one is missing', () => {
    const cases: [string, string][] = [
      ['Topic not found', 'That topic no longer exists.'],
      ['Post not found', 'That post no longer exists.'],
      ['File not found', 'That file no longer exists.'],
      ['Course not found', 'That course no longer exists.'],
    ];
    for (const [title, message] of cases) {
      expect(toApiError(fail(404, { title, status: 404 }))).toEqual({ message, fieldErrors: {} });
    }
  });

  it('404 with no recognisable title still means the course is gone', () => {
    for (const body of [null, undefined, 'Not Found', { title: 'Something else' }, { title: 5 }]) {
      expect(toApiError(fail(404, body)).message).toBe('That course no longer exists.');
    }
  });

  it('a 400 from the topic endpoints shows the server message and keeps the duplicate under "name"', () => {
    const messages = [
      'Name is required.',
      'Name must be 2 to 60 characters.',
      'A topic with that name already exists.',
    ];
    for (const message of messages) {
      const err = new HttpErrorResponse({
        status: 400,
        url: 'https://localhost:7100/api/courses/7/topics',
        error: { title: 'One or more validation errors occurred.', errors: { name: [message] } },
      });
      expect(toApiError(err)).toEqual({ message, fieldErrors: { name: message } });
    }
  });

  it('a 400 from the post endpoints shows the server message and keeps every field', () => {
    const err = new HttpErrorResponse({
      status: 400,
      url: 'https://localhost:7100/api/courses/7/posts',
      error: {
        errors: {
          title: ['Title must be at least 3 characters.'],
          topicId: ['That topic does not belong to this course.'],
          links: ['Link 1 (https://exa...): Only http and https links are allowed.', 'second'],
          files: [
            'lesson.exe: Use a PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX or TXT file.',
          ],
        },
      },
    });
    expect(toApiError(err)).toEqual({
      message: 'Title must be at least 3 characters.',
      fieldErrors: {
        title: 'Title must be at least 3 characters.',
        topicId: 'That topic does not belong to this course.',
        links: 'Link 1 (https://exa...): Only http and https links are allowed.',
        files: 'lesson.exe: Use a PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX or TXT file.',
      },
    });
  });

  it('a 400 from the banner endpoint shows the server message', () => {
    for (const message of ['Photo must be 2 MB or smaller.', 'Use a PNG, JPEG or WebP image.']) {
      const err = new HttpErrorResponse({
        status: 400,
        url: 'https://localhost:7100/api/courses/7/banner',
        error: { title: 'One or more validation errors occurred.', errors: { file: [message] } },
      });
      expect(toApiError(err)).toEqual({ message, fieldErrors: { file: message } });
    }
  });

  it('anything else gets the generic message', () => {
    expect(toApiError(fail(500))).toEqual({
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    });
  });

  it('400 with a plain string for a field takes that string', () => {
    const result = toApiError(fail(400, { errors: { Title: 'Title is required.' } }));
    expect(result.fieldErrors).toEqual({ title: 'Title is required.' });
    expect(result.message).toBe('Title is required.');
  });

  it('400 with a null body or empty field lists falls back to the generic message', () => {
    for (const body of [
      null,
      undefined,
      { errors: {} },
      { errors: { Title: [] } },
      { errors: 5 },
    ]) {
      expect(toApiError(fail(400, body))).toEqual({
        message: 'Something went wrong. Please try again.',
        fieldErrors: {},
      });
    }
  });

  it('keeps only the first message per field and ignores non-string items', () => {
    const result = toApiError(fail(400, { errors: { Title: [42, 'later'], Description: ['ok'] } }));
    expect(result.fieldErrors).toEqual({ description: 'ok' });
  });

  it('other statuses (401, 403, 409, 415, 502, 503) get the generic message', () => {
    for (const status of [401, 403, 409, 415, 502, 503]) {
      expect(toApiError(fail(status)).message).toBe('Something went wrong. Please try again.');
    }
  });

  describe('sign in and register (stage 2)', () => {
    const at = (path: string, status: number, error: unknown = null) =>
      new HttpErrorResponse({ status, error, url: `https://localhost:7100${path}` });

    it('a 401 from /api/auth/login is a wrong email or password', () => {
      expect(toApiError(at('/api/auth/login', 401, { title: 'Unauthorized', detail: 'Failed' }))).toEqual({
        message: 'Wrong email or password.',
        fieldErrors: {},
      });
    });

    it('a 401 from anywhere else is not shown as a wrong password', () => {
      expect(toApiError(at('/api/courses', 401)).message).toBe('Something went wrong. Please try again.');
    });

    it('register 400: an email that is taken goes under "email"', () => {
      const result = toApiError(
        at('/api/auth/register', 400, {
          errors: { DuplicateUserName: ["Username 'a@b.co' is already taken."] },
        }),
      );
      expect(result.fieldErrors).toEqual({ email: 'That email is already registered.' });
      expect(result.message).toBe('That email is already registered.');
    });

    it('register 400: DuplicateEmail reads the same way', () => {
      const result = toApiError(
        at('/api/auth/register', 400, { errors: { DuplicateEmail: ["Email 'a@b.co' is already taken."] } }),
      );
      expect(result.fieldErrors['email']).toBe('That email is already registered.');
    });

    it('register 400: an invalid email goes under "email"', () => {
      const result = toApiError(
        at('/api/auth/register', 400, { errors: { InvalidEmail: ["Email 'x' is invalid."] } }),
      );
      expect(result.fieldErrors).toEqual({ email: 'Enter a valid email address.' });
    });

    it('register 400: every broken password rule goes under "password", in one message', () => {
      const result = toApiError(
        at('/api/auth/register', 400, {
          errors: {
            PasswordTooShort: ['Passwords must be at least 6 characters.'],
            PasswordRequiresDigit: ["Passwords must have at least one digit ('0'-'9')."],
          },
        }),
      );
      expect(result.fieldErrors).toEqual({
        password:
          "Passwords must be at least 6 characters. Passwords must have at least one digit ('0'-'9').",
      });
      expect(result.message).toBe(result.fieldErrors['password']);
    });

    it('register 400: an email problem and a password problem together keep both fields', () => {
      const result = toApiError(
        at('/api/auth/register', 400, {
          errors: {
            DuplicateUserName: ['taken'],
            PasswordRequiresUpper: ["Passwords must have at least one uppercase ('A'-'Z')."],
          },
        }),
      );
      expect(Object.keys(result.fieldErrors).sort()).toEqual(['email', 'password']);
      expect(result.message).toBe('That email is already registered.');
    });

    it('register 400: an unknown code keeps its own message under a lower-cased key', () => {
      const result = toApiError(at('/api/auth/register', 400, { errors: { Surprise: ['Something new.'] } }));
      expect(result).toEqual({ message: 'Something new.', fieldErrors: { surprise: 'Something new.' } });
    });

    it('register 400 with no errors object falls back to the generic message', () => {
      expect(toApiError(at('/api/auth/register', 400, null))).toEqual({
        message: 'Something went wrong. Please try again.',
        fieldErrors: {},
      });
    });

    it('a 400 from another endpoint is still read the old way', () => {
      const result = toApiError(at('/api/courses', 400, { errors: { Title: ['Title is required.'] } }));
      expect(result.fieldErrors).toEqual({ title: 'Title is required.' });
    });
  });
});
