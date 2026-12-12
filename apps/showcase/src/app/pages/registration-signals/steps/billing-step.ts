import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { Button, FloatLabel } from '@dsl/ui';
import { Checkbox, FieldError, InputText, Select } from '@dsl/ui-signals';
import { COUNTRIES } from '../../registration/options';
import { RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/**
 * Étape 3 : facturation. Exerce les champs DÉSACTIVÉS conditionnellement (« même adresse ») et la validation
 * INTER-ÉTAPES (TVA requise si une entreprise a été saisie à l'étape 1). Les règles vivent dans le SCHÉMA
 * (RegistrationForm) : la page ne fait qu'afficher.
 */
@Component({
  selector: 'app-billing-step',
  imports: [Button, Checkbox, FieldError, FloatLabel, FormField, InputText, Select, StepHeading],
  templateUrl: './billing-step.html',
  styleUrl: '../../registration/registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillingStep {
  protected readonly registration = inject(RegistrationForm);

  protected readonly fields = this.registration.form.billing;
  protected readonly company = this.registration.form.participant.company;
  protected readonly countries = COUNTRIES;
  // Plus de `countryInvalid = showErrors(...)` : ui-select reçoit invalid / touched de [formField].

  protected back() {
    void this.registration.navigate('ticket');
  }

  protected async next(event: Event) {
    event.preventDefault();
    if (await this.registration.isStepValid('billing')) void this.registration.navigate('summary');
    else this.registration.focusFirstInvalid('billing');
  }
}
