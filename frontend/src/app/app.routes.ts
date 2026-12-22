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
    path: 'account',
    title: 'Your account',
    canActivate: [authGuard],
    loadComponent: () => import('./account/account-page').then((m) => m.AccountPage),
  },
  {
    // /login and /register share one frame. `bare` tells the app shell to hide its header and backdrop.
    path: '',
    canActivate: [guestGuard],
    data: { bare: true },
    loadComponent: () => import('./auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'Sign in',
        loadComponent: () => import('./auth/login-page').then((m) => m.LoginPage),
      },
      {
        path: 'register',
        title: 'Create an account',
        loadComponent: () => import('./auth/register-page').then((m) => m.RegisterPage),
      },
    ],
  },
];
