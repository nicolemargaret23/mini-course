import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Same rule as the API: the text is trimmed first, then its length is checked.
 * With min above 0, an empty or whitespace-only value gives `required`.
 */
export function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const length = String(control.value ?? '').trim().length;
    if (min > 0 && length === 0) return { required: true };
    if (length < min) return { minlength: { requiredLength: min, actualLength: length } };
    if (length > max) return { maxlength: { requiredLength: max, actualLength: length } };
    return null;
  };
}
