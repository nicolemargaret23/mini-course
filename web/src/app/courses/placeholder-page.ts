import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from '../ui/button/button';
import { EmptyState } from '../ui/empty-state/empty-state';

/** Stand-in for screens that are not built yet, so no link shows a blank page. Replaced one by one. */
@Component({
  selector: 'app-placeholder-page',
  imports: [Button, EmptyState, RouterLink],
  template: `
    <app-empty-state [heading]="heading" message="This page is coming soon.">
      <a appButton variant="secondary" routerLink="/">Back to courses</a>
    </app-empty-state>
  `,
})
export class PlaceholderPage {
  protected readonly heading: string =
    inject(ActivatedRoute).snapshot.data['heading'] ?? 'Coming soon';
}
