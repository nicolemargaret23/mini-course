import { Component, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { Avatar } from './account/avatar';
import { ProfileService } from './account/profile.service';
import { AuthService } from './auth/auth.service';
import { Backdrop } from './ui/backdrop/backdrop';
import { Button } from './ui/button/button';
import { Toasts } from './ui/toast/toasts';

@Component({
  imports: [Avatar, RouterLink, RouterOutlet, Backdrop, Button, Toasts],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly appName = 'Course Catalog';

  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly user = this.auth.currentUser;

  protected readonly profiles = inject(ProfileService);

  protected signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  constructor() {
    effect((onCleanup) => {
      if (!this.user()) return;
      // Quietly: without a profile the header shows the email name and the default avatar.
      const load = untracked(() => this.profiles.load().subscribe({ error: () => undefined }));
      onCleanup(() => load.unsubscribe());
    });
  }

  /**
   * True on a route marked `data: { bare: true }` (sign in, register): the page uses the whole window, so the
   * header and backdrop are hidden. `null` until the first navigation ends, so the header never flashes on /login.
   */
  protected readonly bare = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => isBare(this.router.routerState.snapshot.root)),
    ),
    { initialValue: null },
  );
}

function isBare(route: ActivatedRouteSnapshot | null): boolean {
  for (let r = route; r; r = r.firstChild) {
    if (r.data['bare'] === true) return true;
  }
  return false;
}
