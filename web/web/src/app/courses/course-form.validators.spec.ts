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

  it('title rules: 2 characters fail, 3 pass', () => {
    expect(check(3, 100, 'ab')?.['minlength']).toBeTruthy();
    expect(check(3, 100, 'abc')).toBeNull();
  });

  it('title rules: tabs and new lines count as whitespace', () => {
    expect(check(3, 100, '\t \n ')).toEqual({ required: true });
  });

  it('title rules: exactly 100 passes, 101 fails', () => {
    expect(check(3, 100, 'a'.repeat(100))).toBeNull();
    expect(check(3, 100, 'a'.repeat(101))?.['maxlength']).toBeTruthy();
  });

  it('description rules: 500 passes, 501 and 10,000 fail', () => {
    expect(check(0, 500, 'a'.repeat(500))).toBeNull();
    expect(check(0, 500, 'a'.repeat(501))?.['maxlength']).toBeTruthy();
    expect(check(0, 500, 'a'.repeat(10_000))?.['maxlength']).toBeTruthy();
  });

  it('reports the real and the allowed length', () => {
    expect(check(3, 100, 'ab')?.['minlength']).toEqual({ requiredLength: 3, actualLength: 2 });
    expect(check(3, 100, 'a'.repeat(101))?.['maxlength']).toEqual({
      requiredLength: 100,
      actualLength: 101,
    });
  });

  it('treats null as empty', () => {
    expect(trimmedLength(3, 100)(new FormControl(null))).toEqual({ required: true });
    expect(trimmedLength(0, 500)(new FormControl(null))).toBeNull();
  });
});
