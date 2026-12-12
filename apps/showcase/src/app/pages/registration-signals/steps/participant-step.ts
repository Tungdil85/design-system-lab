import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { Button, FloatLabel } from '@dsl/ui';
import { FieldError, InputText } from '@dsl/ui-signals';
import { RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/** Étape 1 : qui s'inscrit. Exerce les validateurs synchrones et le validateur ASYNCHRONE de l'email. */
@Component({
  selector: 'app-participant-step',
  imports: [Button, FieldError, FloatLabel, FormField, InputText, StepHeading],
  templateUrl: './participant-step.html',
  styleUrl: '../../registration/registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantStep {
  private readonly registration = inject(RegistrationForm);

  /** Le sous-arbre de l'étape : `fields.email` est un FieldTree (plus de `group.controls`). */
  protected readonly fields = this.registration.form.participant;

  /** Vérification de l'email en cours : l'état du champ est DÉJÀ un signal (plus de toSignal(statusChanges)). */
  protected readonly emailChecking = computed(() => this.fields.email().pending());
  protected readonly submitting = signal(false);

  protected async next(event: Event) {
    event.preventDefault();
    this.submitting.set(true);
    const valid = await this.registration.isStepValid('participant');
    this.submitting.set(false);
    if (valid) void this.registration.navigate('ticket');
    else this.registration.focusFirstInvalid('participant');
  }
}
