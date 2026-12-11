import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Button, Checkbox, FieldError, Message, ToastService } from '@dsl/ui';
import { firstValueFrom } from 'rxjs';
import { EventsApi } from '../../../api/events-api';
import { RegistrationStep } from '../../../models/registration';
import { focusFirstInvalid } from '../focus-first-invalid';
import { COUNTRIES, DIETS, labelOf, showErrors, TICKET_LABELS } from '../options';
import { priceLines } from '../price';
import { RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/**
 * Étape 4 : récapitulatif en lecture seule, prix calculé, CGU et soumission asynchrone
 * (succès → toast + retour à la liste ; erreur serveur → message, saisie conservée).
 */
@Component({
  selector: 'app-summary-step',
  imports: [Button, Checkbox, CurrencyPipe, FieldError, Message, ReactiveFormsModule, StepHeading],
  templateUrl: './summary-step.html',
  styleUrl: '../registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SummaryStep {
  protected readonly registration = inject(RegistrationForm);
  private readonly api = inject(EventsApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly group = this.registration.form.controls.summary;
  protected readonly cguInvalid = showErrors(this.group.controls.cgu);

  // Les étapes précédentes ne changent pas tant qu'on est sur cette page : une photo suffit.
  private readonly event = this.registration.event();
  private readonly value = this.registration.form.getRawValue();
  protected readonly participant = this.value.participant;
  protected readonly ticket = this.value.ticket;
  protected readonly billing = this.registration.form.value.billing;
  protected readonly hasCompany = this.registration.hasCompany();

  protected readonly ticketLabel = this.ticket.ticket ? TICKET_LABELS[this.ticket.ticket] : '—';
  protected readonly dietLabel = this.ticket.diet ? labelOf(DIETS, this.ticket.diet) : 'Aucun';
  protected readonly countryLabel = labelOf(COUNTRIES, this.billing?.country);
  protected readonly workshopTitles = this.ticket.workshops
    .map((id) => this.event?.workshops.find((workshop) => workshop.id === id)?.title ?? id)
    .join(', ');

  protected readonly lines = this.event
    ? priceLines(this.event, { ...this.ticket, companions: this.ticket.companions.length })
    : [];
  protected readonly total = this.lines.reduce((sum, line) => sum + line.amount, 0);

  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected edit(step: RegistrationStep) {
    void this.registration.navigate(step);
  }

  protected back() {
    void this.registration.navigate('billing');
  }

  protected async confirm() {
    if (this.submitting() || !this.event) return;
    if (!(await this.registration.isStepValid('summary'))) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    this.submitting.set(true);
    this.serverError.set(null);
    try {
      await firstValueFrom(this.api.register(this.registration.request(this.event)));
      this.toast.add({
        severity: 'success',
        summary: 'Inscription confirmée',
        detail: `À bientôt à ${this.event.title}, ${this.participant.firstName} !`,
      });
      // D'abord quitter le wizard, PUIS effacer le brouillon (sinon cette page s'afficherait vide un instant).
      await this.router.navigate(['/events']);
      this.registration.complete();
    } catch (error) {
      // La saisie est conservée : l'utilisateur peut simplement réessayer.
      const status = error instanceof HttpErrorResponse ? ` (erreur ${error.status})` : '';
      this.serverError.set(`L'inscription n'a pas pu être enregistrée${status}. Votre saisie est conservée, réessayez.`);
    } finally {
      this.submitting.set(false);
    }
  }
}
