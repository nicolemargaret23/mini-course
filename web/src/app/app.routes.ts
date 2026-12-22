import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth/auth.guards';

// 'courses/new' must stay above 'courses/:id', or "new" would be read as an id.
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Courses',
    canActivate: [authGuard],
    loadComponent: () => import('./courses/course-list-page').then((m) => m.CourseListPage),
  },
  {
    path: 'courses/new',
    title: 'Add course',
    canActivate: [authGuard],
    loadComponent: () => import('./courses/course-form-page').then((m) => m.CourseFormPage),
  },
  {
    path: 'courses/:id',
    title: 'Course',
    canActivate: [authGuard],
    loadComponent: () => import('./courses/course-detail-page').then((m) => m.CourseDetailPage),
  },
  {
    path: 'courses/:id/edit',
    title: 'Edit course',
    canActivate: [authGuard],
    loadComponent: () => import('./courses/course-form-page').then((m) => m.CourseFormPage),
  },
  {
    path: 'login',
    title: 'Sign in',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    title: 'Create an account',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/register-page').then((m) => m.RegisterPage),
  },
];
