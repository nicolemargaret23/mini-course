import { FormControl } from '@angular/forms';
import { trimmedLength } from './course-form.validators';

const check = (min: number, max: number, value: string) =>
  trimmedLength(min, max)(new FormControl(value));

describe('trimmedLength', () => {
  it('treats blank and whitespace-only as required when a minimum is set', () => {
    expect(check(3, 100, '')).toEqual({ required: true });
    expect(check(3, 100, '     ')).toEqual({ required: true });
  });

  it('counts the trimmed text for the minimum', () => {
    expect(check(3, 100, '  ab  ')?.['minlength']).toBeTruthy();
    expect(check(3, 100, '  abc  ')).toBeNull();
  });

  it('counts the trimmed text for the maximum', () => {
    expect(check(3, 100, 'a'.repeat(100))).toBeNull();
    expect(check(3, 100, ' ' + 'a'.repeat(100) + ' ')).toBeNull();
    expect(check(3, 100, 'a'.repeat(101))?.['maxlength']).toBeTruthy();
  });

  it('allows an empty value when there is no minimum', () => {
    expect(check(0, 500, '')).toBeNull();
    expect(check(0, 500, 'a'.repeat(501))?.['maxlength']).toBeTruthy();
  });
});
