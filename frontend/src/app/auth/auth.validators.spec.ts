import { FormControl, FormGroup, Validators } from '@angular/forms';
import { emailFormat, firstMessage, matchesControl } from './auth.validators';

describe('emailFormat', () => {
  it.each(['a@b', 'nicole@example.com', '  nicole@example.com  ', 'a.b+c@d.co'])(
    'accepts "%s"',
    (value) => expect(emailFormat(new FormControl(value))).toBeNull(),
  );

  it.each(['nicole', 'nicole@', '@example.com', 'a b@c.d', 'a@b@c'])('refuses "%s"', (value) =>
    expect(emailFormat(new FormControl(value))).toEqual({ email: true }),
  );

  it('lets a blank value pass so required can report it', () => {
    expect(emailFormat(new FormControl(''))).toBeNull();
    expect(emailFormat(new FormControl('   '))).toBeNull();
  });
});

describe('matchesControl', () => {
  const make = (password: string, confirm: string) => {
    const group = new FormGroup({
      password: new FormControl(password),
      confirm: new FormControl(confirm, [Validators.required, matchesControl('password')]),
    });
    // A control is first checked before it has a parent, so check again, as typing in the page does.
    group.controls.confirm.updateValueAndValidity();
    return group;
  };

  it('passes when both are the same', () => {
    expect(make('Abc123!x', 'Abc123!x').controls.confirm.errors).toBeNull();
  });

  it('reports a mismatch, and is case sensitive', () => {
    expect(make('Abc123!x', 'Abc123!X').controls.confirm.errors).toEqual({ mismatch: true });
  });

  it('leaves a blank confirm to required', () => {
    expect(make('Abc123!x', '').controls.confirm.errors).toEqual({ required: true });
  });

  it('is fine on its own, without a sibling', () => {
    expect(matchesControl('password')(new FormControl('x'))).toBeNull();
  });
});

describe('firstMessage', () => {
  const messages = { required: 'Required.', email: 'Bad email.' };
  const control = new FormControl('', Validators.required);

  it('is null until it should show', () => {
    expect(firstMessage(control, false, messages)).toBeNull();
  });

  it('returns the message for the first known error', () => {
    expect(firstMessage(control, true, messages)).toBe('Required.');
  });

  it('is null when the control is valid or the error has no message', () => {
    expect(firstMessage(new FormControl('ok', Validators.required), true, messages)).toBeNull();
    expect(firstMessage(new FormControl('', Validators.required), true, {})).toBeNull();
  });
});
