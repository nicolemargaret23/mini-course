import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { AuthField } from './auth-field';

describe('AuthField', () => {
  let fixture: ComponentFixture<AuthField>;
  const el = () => fixture.nativeElement as HTMLElement;
  const input = () => el().querySelector('input') as HTMLInputElement;

  const make = (type: 'text' | 'email' | 'password', error: string | null = null) => {
    fixture = TestBed.createComponent(AuthField);
    fixture.componentRef.setInput('label', 'Password');
    fixture.componentRef.setInput('fieldId', 'pw');
    fixture.componentRef.setInput('control', new FormControl('secret', { nonNullable: true }));
    fixture.componentRef.setInput('type', type);
    fixture.componentRef.setInput('error', error);
    fixture.detectChanges();
  };

  it('ties a real label to the input', () => {
    make('text');
    const label = el().querySelector('label')!;
    expect(label.getAttribute('for')).toBe('pw');
    expect(input().id).toBe('pw');
    expect(label.textContent).toContain('Password');
  });

  it('shows no toggle on a normal field', () => {
    make('email');
    expect(el().querySelector('.toggle')).toBeNull();
  });

  it('the toggle switches a password between hidden and shown, with aria-pressed and one fixed label', () => {
    make('password');
    const toggle = el().querySelector<HTMLButtonElement>('.toggle')!;
    expect(input().type).toBe('password');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Show password');

    toggle.click();
    fixture.detectChanges();
    expect(input().type).toBe('text');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Show password');
    expect(toggle.type).toBe('button');

    toggle.click();
    fixture.detectChanges();
    expect(input().type).toBe('password');
  });

  it('marks the input invalid and links the message to it', () => {
    make('text', 'Email is required.');
    const message = el().querySelector('.field-error')!;
    expect(message.textContent).toContain('Email is required.');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')).toBe(message.id);
  });

  it('has no error attributes when there is no message', () => {
    make('text');
    expect(input().hasAttribute('aria-invalid')).toBe(false);
    expect(input().hasAttribute('aria-describedby')).toBe(false);
    expect(el().querySelector('.field-error')).toBeNull();
  });
});
