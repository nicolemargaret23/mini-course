import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Email shape: something, an @, something, no spaces. Deliberately loose. The API (Identity) is the authority
 * and answers a bad address with its own message, so the client only stops obvious typos.
 * A blank value passes here: Validators.required reports that.
 */
export function emailFormat(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();
  return value === '' || /^[^\s@]+@[^\s@]+$/.test(value) ? null : { email: true };
}

/** For "confirm password": the value must equal the sibling control. Blank passes (required reports that). */
export function matchesControl(otherName: string): ValidatorFn {
  return (control) => {
    const other = control.parent?.get(otherName);
    const value = String(control.value ?? '');
    if (!other || value === '') return null;
    return value === String(other.value ?? '') ? null : { mismatch: true };
  };
}

/** The first message whose error key is on the control, or null. Nothing shows until `show` is true (touched or submitted). */
export function firstMessage(
  control: AbstractControl,
  show: boolean,
  messages: Record<string, string>,
): string | null {
  if (!show || !control.errors) return null;
  const key = Object.keys(control.errors).find((k) => messages[k]);
  return key ? messages[key] : null;
}
