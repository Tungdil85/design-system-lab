import { ChangeDetectionStrategy, Component, ElementRef, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Button, Checkbox, FieldError, FloatLabel, InputText, Select } from '@dsl/ui';
import { focusFirstInvalid } from '../focus-first-invalid';
import { COUNTRIES, showErrors } from '../options';
import { RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/**
 * Étape 3 : facturation. Exerce les champs DÉSACTIVÉS conditionnellement (« même adresse ») et la validation
 * INTER-ÉTAPES (TVA requise si une entreprise a été saisie à l'étape 1). Les règles vivent dans
 * RegistrationForm : la page ne fait qu'afficher.
 */
@Component({
  selector: 'app-billing-step',
  imports: [Button, Checkbox, FieldError, FloatLabel, InputText, ReactiveFormsModule, Select, StepHeading],
  templateUrl: './billing-step.html',
  styleUrl: '../registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillingStep {
  protected readonly registration = inject(RegistrationForm);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly group = this.registration.form.controls.billing;
  protected readonly controls = this.group.controls;
  protected readonly company = this.registration.form.controls.participant.controls.company;
  protected readonly countries = COUNTRIES;
  protected readonly countryInvalid = showErrors(this.controls.country);

  protected back() {
    void this.registration.navigate('ticket');
  }

  protected async next() {
    if (await this.registration.isStepValid('billing')) void this.registration.navigate('summary');
    else focusFirstInvalid(this.host.nativeElement);
  }
}
