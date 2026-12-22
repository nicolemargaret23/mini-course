import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { concatMap, Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { toApiError } from '../courses/api-error';
import { Button } from '../ui/button/button';
import { Dialog } from '../ui/dialog/dialog';
import { ToastService } from '../ui/toast/toast.service';
import { Avatar, PRESETS } from './avatar';
import { PhotoCropper } from './photo-cropper';
import { Profile, ProfileService } from './profile.service';

@Component({
  selector: 'app-account-page',
  imports: [Avatar, Button, Dialog, PhotoCropper, RouterLink],
  template: `
    <a class="back" routerLink="/"><span aria-hidden="true">←</span> Back to courses</a>
    <section class="card">
      <h2>Your account</h2>
      <app-avatar class="big" [preset]="preset() ?? profiles.profile()?.avatar ?? null"
        [photo]="photo()?.url ?? (preset() ? null : profiles.photo())" />
      <div class="presets" role="group" aria-label="Preset avatars">
        @for (p of presets; track p) {
          <button type="button" [attr.aria-label]="p"
            [attr.aria-pressed]="!photo() && (preset() ?? profiles.profile()?.avatar) === p"
            [disabled]="busy() || !profiles.profile()" (click)="choose(p)">
            <app-avatar [preset]="p" />
          </button>
        }
      </div>
      <app-photo-cropper #cropper [busy]="busy()" (cropped)="usePhoto($event)" />

      <div class="field">
        <label for="display-name">Display name</label>
        <input #field id="display-name" maxlength="40" autocomplete="nickname" [value]="name()" (input)="name.set(field.value)" />
        <p class="muted">{{ auth.currentUser()?.email }}</p>
      </div>
      @if (cropper.cropping()) {
        <p class="muted center">Choose Use photo or Cancel before saving.</p>
      } @else if (preset() || photo()) {
        <p class="muted center" role="status">Your new picture is not saved yet.</p>
      }
      <button appButton type="button" class="save"
        [disabled]="busy() || !profiles.profile() || cropper.cropping()" (click)="save()">Save changes</button>
    </section>

    <section class="card danger">
      <h2>Danger zone</h2>
      <div class="danger-row">
        <p>Deleting your account removes your courses, posts and files for good.</p>
        <button appButton variant="danger" type="button" class="ask" (click)="confirm.set(true)">Delete account</button>
      </div>
    </section>

    <app-dialog heading="Delete your account?" [(open)]="confirm" [dismissible]="!busy()">
      <p>This cannot be undone. Enter your password to confirm.</p>
      <label for="password">Password</label>
      <input #pw id="password" type="password" autocomplete="current-password" [value]="password()" (input)="password.set(pw.value)" />
      <button appButton dialogAction variant="secondary" type="button" [disabled]="busy()" (click)="confirm.set(false)">Cancel</button>
      <button appButton dialogAction variant="danger" type="button" class="destroy" [disabled]="busy() || !password()" (click)="destroy()">Delete account</button>
    </app-dialog>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-5); }
    .back { display: inline-flex; align-items: center; gap: var(--space-2); justify-self: start; min-height: 2.75rem;
      padding: 0 var(--space-4); border: 1px solid var(--color-border); border-radius: var(--radius-pill);
      background: var(--color-surface); font-weight: 700; text-decoration: none; }
    .back:hover { background: var(--color-tint-1); }
    .card { width: 100%; max-width: 36rem; justify-self: center; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); padding: var(--space-5);
      background: var(--color-surface); border: 1px solid transparent; border-radius: var(--radius-lg); box-shadow: var(--shadow-md); }
    .big { --avatar-size: 8rem; justify-self: center; }
    .presets { display: grid; grid-template-columns: repeat(4, max-content); justify-content: center; justify-self: center;
      gap: var(--space-3); padding: var(--space-4); border-radius: var(--radius-lg);
      background: color-mix(in srgb, var(--color-accent) 8%, var(--color-surface)); }
    .presets button { padding: var(--space-1); border: 2px solid transparent; border-radius: 50%; background: none; cursor: pointer; }
    .presets button[aria-pressed='true'] { border-color: var(--color-accent); background: var(--color-surface); }
    .field { display: grid; gap: var(--space-2); }
    .muted { color: var(--color-muted); font-size: var(--text-sm); overflow-wrap: anywhere; }
    .center { text-align: center; }
    .save { justify-self: center; }
    .danger { border-color: color-mix(in srgb, var(--color-danger) 40%, transparent);
      background: color-mix(in srgb, var(--color-danger) 6%, var(--color-surface)); }
    .danger-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-4); }
    .danger-row p { flex: 1 1 14rem; }
  `,
})
export class AccountPage {
  protected readonly auth = inject(AuthService);
  protected readonly profiles = inject(ProfileService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly presets = PRESETS;
  protected readonly name = linkedSignal(() => this.profiles.name());
  protected readonly busy = signal(false);
  protected readonly preset = signal<string | null>(null);
  protected readonly photo = signal<{ blob: Blob; url: string } | null>(null);
  protected readonly confirm = signal(false);
  protected readonly password = linkedSignal(() => (this.confirm(), ''));

  constructor() {
    this.run(this.profiles.load(), () => undefined);
    this.destroyRef.onDestroy(() => this.setPhoto(null));
  }

  /** Picking only previews. Nothing is sent until Save changes. */
  protected choose(preset: string): void {
    this.setPhoto(null);
    this.preset.set(preset);
  }

  protected usePhoto(blob: Blob): void {
    this.preset.set(null);
    this.setPhoto(blob);
  }

  protected save(): void {
    const name = this.name();
    const photo = this.photo();
    const call = photo
      ? this.profiles.upload(photo.blob).pipe(concatMap(() => this.profiles.save(name, null)))
      : this.profiles.save(name, this.preset());
    this.run(call, () => {
      this.preset.set(null);
      this.setPhoto(null);
      this.toasts.show('Changes saved');
    });
  }

  private setPhoto(blob: Blob | null): void {
    const old = this.photo();
    if (old) URL.revokeObjectURL(old.url);
    this.photo.set(blob && { blob, url: URL.createObjectURL(blob) });
  }

  protected signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  protected destroy(): void {
    this.run(this.profiles.deleteAccount(this.password()), () => {
      this.confirm.set(false);
      this.toasts.show('Account deleted');
      this.signOut();
    });
  }

  private run(call: Observable<Profile | void>, done: () => void): void {
    this.busy.set(true);
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.busy.set(false);
        done();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.toasts.show(toApiError(err).message, 'error');
      },
    });
  }
}
