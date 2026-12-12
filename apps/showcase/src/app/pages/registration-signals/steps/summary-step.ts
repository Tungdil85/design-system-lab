import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { Button, Message, ToastService } from '@dsl/ui';
import { Checkbox, FieldError } from '@dsl/ui-signals';
import { firstValueFrom } from 'rxjs';
import { EventsApi } from '../../../api/events-api';
import { RegistrationStep } from '../../../models/registration';
import { COUNTRIES, DIETS, labelOf, TICKET_LABELS } from '../../registration/options';
import { priceLines } from '../../registration/price';
import { RegistrationForm, selectedWorkshops } from '../registration-form';
import { StepHeading } from '../step-heading';

/**
 * Étape 4 : récapitulatif en lecture seule, prix calculé, CGU et soumission asynchrone
 * (succès → toast + retour à la liste ; erreur serveur → message, saisie conservée).
 */
@Component({
  selector: 'app-summary-step',
  imports: [Button, Checkbox, CurrencyPipe, FieldError, FormField, Message, StepHeading],
  templateUrl: './summary-step.html',
  styleUrl: '../../registration/registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SummaryStep {
  protected readonly registration = inject(RegistrationForm);
  private readonly api = inject(EventsApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly fields = this.registration.form.summary;
  // Plus de `cguInvalid = showErrors(...)` : ui-checkbox reçoit invalid / touched de [formField].

  // Les étapes précédentes ne changent pas tant qu'on est sur cette page : une photo suffit.
  // (Une photo du MODÈLE : plus besoin de choisir entre `form.value` et `getRawValue()`.)
  private readonly event = this.registration.event();
  private readonly value = this.registration.model();
  protected readonly participant = this.value.participant;
  protected readonly ticket = this.value.ticket;
  protected readonly billing = this.value.billing;
  protected readonly hasCompany = this.registration.hasCompany();

  protected readonly ticketLabel = this.ticket.ticket ? TICKET_LABELS[this.ticket.ticket] : '—';
  protected readonly dietLabel = this.ticket.diet ? labelOf(DIETS, this.ticket.diet) : 'Aucun';
  protected readonly countryLabel = labelOf(COUNTRIES, this.billing.country);
  protected readonly workshopTitles = selectedWorkshops(this.ticket)
    .map((id) => this.event?.workshops.find((workshop) => workshop.id === id)?.title ?? id)
    .join(', ');

  protected readonly lines = this.event
    ? priceLines(this.event, {
        ticket: this.ticket.ticket,
        workshops: selectedWorkshops(this.ticket),
        companions: this.ticket.companions.length,
      })
    : [];
  protected readonly total = this.lines.reduce((sum, line) => sum + line.amount, 0);

  protected readonly serverError = signal<string | null>(null);

  protected edit(step: RegistrationStep) {
    void this.registration.navigate(step);
  }

  protected back() {
    void this.registration.navigate('billing');
  }

  /**
   * `submit()` de Signal Forms remplace le trio « garde anti double-clic + markAllAsTouched + signal submitting » :
   * il marque l'étape comme touchée, refuse un 2e envoi pendant le 1er, expose `submitting()`, et n'appelle
   * `action` que si l'étape est valide (sinon `onInvalid`).
   */
  protected async confirm(event: Event) {
    event.preventDefault();
    const registrationEvent = this.event;
    if (!registrationEvent) return;

    await submit(this.fields, {
      action: async () => {
        this.serverError.set(null);
        try {
          await firstValueFrom(this.api.register(this.registration.request(registrationEvent)));
          this.toast.add({
            severity: 'success',
            summary: 'Inscription confirmée',
            detail: `À bientôt à ${registrationEvent.title}, ${this.participant.firstName} !`,
          });
          // D'abord quitter le wizard, PUIS effacer le brouillon (sinon cette page s'afficherait vide un instant).
          await this.router.navigate(['/events']);
          this.registration.complete();
        } catch (error) {
          // La saisie est conservée : l'utilisateur peut simplement réessayer.
          const status = error instanceof HttpErrorResponse ? ` (erreur ${error.status})` : '';
          this.serverError.set(`L'inscription n'a pas pu être enregistrée${status}. Votre saisie est conservée, réessayez.`);
        }
        return undefined;
      },
      onInvalid: () => this.registration.focusFirstInvalid('summary'),
    });
  }
}
