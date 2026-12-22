import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth.service';

export interface Profile {
  email: string;
  displayName: string | null;
  avatar: string | null;
  avatarUrl: string | null;
}

@Service()
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiOrigin}/api/profile`;
  private readonly stored = signal<Profile | null>(null);

  /** Only ever the signed-in user's profile, so sign out or a new user hides the old one. */
  readonly profile = computed(() => {
    const p = this.stored();
    const email = this.auth.currentUser()?.email.toLowerCase();
    return p && p.email.toLowerCase() === email ? p : null;
  });
  readonly name = computed(
    () => this.profile()?.displayName ?? this.auth.currentUser()?.email.split('@')[0] ?? '',
  );
  readonly photo = computed(() => {
    const path = this.profile()?.avatarUrl;
    return path ? environment.apiOrigin + path : null;
  });

  load(): Observable<Profile> {
    return this.keep(this.http.get<Profile>(this.url));
  }

  /** A preset replaces the photo; null keeps the current picture. */
  save(displayName: string, avatar: string | null): Observable<Profile> {
    return this.keep(this.http.put<Profile>(this.url, { displayName, avatar }));
  }

  upload(photo: Blob): Observable<Profile> {
    const body = new FormData();
    body.append('file', photo, 'avatar.png');
    return this.keep(this.http.put<Profile>(`${this.url}/avatar`, body));
  }

  deleteAccount(password: string): Observable<void> {
    return this.http.post<void>(`${this.url}/delete`, { password });
  }

  private keep(call: Observable<Profile>): Observable<Profile> {
    return call.pipe(tap((p) => this.stored.set(p)));
  }
}
