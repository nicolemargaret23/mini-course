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

  it('anything else gets the generic message', () => {
    expect(toApiError(fail(500))).toEqual({
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    });
  });
});
