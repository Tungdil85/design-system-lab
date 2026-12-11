import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  { path: '', redirectTo: 'events', pathMatch: 'full' },
  {
    path: 'events',
    title: 'Évènements',
    loadComponent: () => import('./pages/events/events-list').then((m) => m.EventsList),
  },
  {
    path: 'events/:eventId/register',
    loadChildren: () => import('./pages/registration/registration.routes').then((m) => m.registrationRoutes),
  },
  {
    path: 'theme',
    loadComponent: () => import('./pages/theme/theme').then((m) => m.Theme),
  },
  {
    path: 'components',
    loadComponent: () => import('./pages/components/components').then((m) => m.Components),
  },
  {
    path: 'sandbox',
    title: 'Bac à sable',
    loadComponent: () => import('./pages/sandbox/sandbox').then((m) => m.Sandbox),
  },
];
