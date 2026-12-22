import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { Backdrop } from './ui/backdrop/backdrop';
import { Button } from './ui/button/button';
import { Toasts } from './ui/toast/toasts';

@Component({
  imports: [RouterLink, RouterOutlet, Backdrop, Button, Toasts],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly appName = 'Course Catalog';

  private readonly router = inject(Router);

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
