import { Routes } from '@angular/router';
import { provideErrorMessages } from '@dsl/ui';
import { registrationStepGuard } from './registration.guard';
import { MAX_WORKSHOPS, RegistrationForm } from './registration-form';
import { RegistrationShell } from './registration-shell';

/**
 * `/events/:eventId/register/:step` — une route par étape.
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
    providers: [
      RegistrationForm,
      provideErrorMessages({
        emailTaken: () => 'Cet email est déjà inscrit à cet évènement',
        phone: () => 'Numéro invalide (ex. 06 12 34 56 78)',
        studentCard: () => 'N° de carte invalide (8 à 12 lettres ou chiffres)',
        maxSelection: () => `${MAX_WORKSHOPS} ateliers maximum`,
        zip: () => 'Code postal invalide (5 chiffres)',
        vat: () => 'N° de TVA invalide (ex. FR12345678901)',
        requiredTrue: () => 'Vous devez accepter les conditions générales',
      }),
    ],
    children: [
      { path: '', redirectTo: 'participant', pathMatch: 'full' },
      {
        path: 'participant',
        title: 'Inscription – Participant',
        data: { step: 'participant' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/participant-step').then((m) => m.ParticipantStep),
      },
      {
        path: 'ticket',
        title: 'Inscription – Billet & options',
        data: { step: 'ticket' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/ticket-step').then((m) => m.TicketStep),
      },
      {
        path: 'billing',
        title: 'Inscription – Facturation',
        data: { step: 'billing' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/billing-step').then((m) => m.BillingStep),
      },
      {
        path: 'summary',
        title: 'Inscription – Récapitulatif',
        data: { step: 'summary' },
        canActivate: [registrationStepGuard],
        loadComponent: () => import('./steps/summary-step').then((m) => m.SummaryStep),
      },
      { path: '**', redirectTo: 'participant' },
    ],
  },
];
