import { Routes } from '@angular/router';

// 'courses/new' must stay above 'courses/:id', or "new" would be read as an id.
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Courses',
    loadComponent: () => import('./courses/course-list-page').then((m) => m.CourseListPage),
  },
  {
    path: 'courses/new',
    title: 'Add course',
    loadComponent: () => import('./courses/course-form-page').then((m) => m.CourseFormPage),
  },
  {
    path: 'courses/:id',
    title: 'Course',
    data: { heading: 'Course details' },
    loadComponent: () => import('./courses/placeholder-page').then((m) => m.PlaceholderPage),
  },
  {
    path: 'courses/:id/edit',
    title: 'Edit course',
    loadComponent: () => import('./courses/course-form-page').then((m) => m.CourseFormPage),
  },
  // Temporary: removed in the last step of stage 1.
  {
    path: 'design-preview',
    loadComponent: () =>
      import('./pages/design-preview/design-preview').then((m) => m.DesignPreview),
  },
];
