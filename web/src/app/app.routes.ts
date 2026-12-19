import { Routes } from '@angular/router';

export const routes: Routes = [
  // Temporary: remove with the design-preview page when the real list screen ships.
  { path: '', pathMatch: 'full', redirectTo: 'design-preview' },
  {
    path: 'design-preview',
    loadComponent: () =>
      import('./pages/design-preview/design-preview').then((m) => m.DesignPreview),
  },
];
