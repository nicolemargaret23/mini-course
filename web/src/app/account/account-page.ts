import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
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
    <a routerLink="/">← Back to courses</a>
    <section class="card">
      <h2>Your account</h2>
      <app-avatar class="big" [preset]="profiles.profile()?.avatar ?? null" [photo]="profiles.photo()" />
      <div class="presets" role="group" aria-label="Preset avatars">
        @for (p of presets; track p) {
          <button type="button" [attr.aria-label]="p" [attr.aria-pressed]="profiles.profile()?.avatar === p"
            [disabled]="busy() || !profiles.profile()" (click)="choose(p)">
            <app-avatar [preset]="p" />
          </button>
        }
      </div>
      <app-photo-cropper [busy]="busy()" (cropped)="upload($event)" />
    </section>

    <section class="card">
      <label for="display-name">Display name</label>
      <input #field id="display-name" maxlength="40" autocomplete="nickname" [value]="name()" (input)="name.set(field.value)" />
      <p>{{ auth.currentUser()?.email }}</p>
      <button appButton type="button" class="save" [disabled]="busy() || !profiles.profile()" (click)="saveName()">Save</button>
      <button appButton variant="secondary" type="button" (click)="signOut()">Sign out</button>
    </section>

    <section class="card danger">
      <h2>Danger zone</h2>
      <p>Deleting your account removes your courses, posts and files for good.</p>
      <button appButton variant="danger-outline" type="button" class="ask" (click)="confirm.set(true)">Delete account</button>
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
    :host { display: grid; gap: var(--space-5); max-width: 36rem; margin-inline: auto; }
    .card { display: grid; gap: var(--space-4); justify-items: start; padding: var(--space-5);
      background: var(--color-surface); border-radius: var(--radius-lg); box-shadow: var(--shadow-md); }
    .big { --avatar-size: 8rem; }
    .presets { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .presets button { padding: var(--space-1); border: 2px solid transparent; border-radius: 50%; background: none; cursor: pointer; }
    .presets button[aria-pressed='true'] { border-color: var(--color-accent); }
    .danger { border: 2px solid var(--color-danger); }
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
  protected readonly confirm = signal(false);
  protected readonly password = linkedSignal(() => (this.confirm(), ''));

  constructor() {
    this.run(this.profiles.load(), () => undefined);
  }

  protected saveName(): void {
    this.run(this.profiles.save(this.name(), null), () => this.toasts.show('Changes saved'));
  }

  protected choose(preset: string): void {
    const current = this.profiles.profile()?.displayName ?? '';
    this.run(this.profiles.save(current, preset), () => this.toasts.show('Changes saved'));
  }

  protected upload(photo: Blob): void {
    this.run(this.profiles.upload(photo), () => this.toasts.show('Changes saved'));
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
