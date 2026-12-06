import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  { path: '', redirectTo: 'theme', pathMatch: 'full' },
  {
    path: 'theme',
    loadComponent: () => import('./pages/theme/theme').then((m) => m.Theme),
  },
];
