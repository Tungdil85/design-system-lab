import { Routes } from '@angular/router';
import { registrationStepGuard } from './registration.guard';
import { RegistrationForm } from './registration-form';
import { RegistrationShell } from './registration-shell';

/**
 * `/events/:eventId/register-signals/:step` — une route par étape. Même architecture que la version
 * Reactive Forms (`../registration/registration.routes.ts`) : seules changent les différences dues à Signal Forms.
 *
 * `RegistrationForm` est fourni ICI (et pas en root) : partagé par la coquille, les 4 pages et le guard.
 * Attention : l'injecteur d'une route vit aussi longtemps que sa configuration — il n'est PAS détruit quand
 * on quitte le wizard. Le brouillon survit donc à un aller-retour vers la liste (pratique), et c'est
 * `RegistrationForm` qui repart à zéro : changement d'évènement (`start`) ou inscription confirmée (`complete`).
 */
export const registrationRoutes: Routes = [
  {
    path: '',
    component: RegistrationShell,
    // Plus de provideErrorMessages : chaque message est déclaré dans le schéma, à côté de sa règle.
    providers: [RegistrationForm],
    children: [
      { path: '', redirectTo: 'participant', pathMatch: 'full' },
      {
        path: 'participant',
        title: 'Inscription (Signal Forms) – Participant',
        data: { step: 'participant' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/participant-step').then((m) => m.ParticipantStep),
      },
      {
        path: 'ticket',
        title: 'Inscription (Signal Forms) – Billet & options',
        data: { step: 'ticket' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/ticket-step').then((m) => m.TicketStep),
      },
      {
        path: 'billing',
        title: 'Inscription (Signal Forms) – Facturation',
        data: { step: 'billing' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/billing-step').then((m) => m.BillingStep),
      },
      {
        path: 'summary',
        title: 'Inscription (Signal Forms) – Récapitulatif',
        data: { step: 'summary' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/summary-step').then((m) => m.SummaryStep),
      },
      { path: '**', redirectTo: 'participant' },
    ],
  },
];
