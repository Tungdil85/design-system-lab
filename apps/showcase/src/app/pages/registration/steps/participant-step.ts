import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { Button, FieldError, FloatLabel, InputText } from '@dsl/ui';
import { map } from 'rxjs';
import { focusFirstInvalid } from '../focus-first-invalid';
import { RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/** Étape 1 : qui s'inscrit. Exerce les validateurs synchrones et le validateur ASYNCHRONE de l'email. */
@Component({
  selector: 'app-participant-step',
  imports: [Button, FieldError, FloatLabel, InputText, ReactiveFormsModule, StepHeading],
  templateUrl: './participant-step.html',
  styleUrl: '../registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantStep {
  private readonly registration = inject(RegistrationForm);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly group = this.registration.form.controls.participant;
  protected readonly controls = this.group.controls;

  /** Vérification de l'email en cours (le validateur asynchrone tourne) : annoncée dans une région status. */
  protected readonly emailChecking = toSignal(
    this.controls.email.statusChanges.pipe(map((status) => status === 'PENDING')),
    { initialValue: this.controls.email.pending },
  );
  protected readonly submitting = signal(false);

  protected async next() {
    this.submitting.set(true);
    const valid = await this.registration.isStepValid('participant');
    this.submitting.set(false);
    if (valid) void this.registration.navigate('ticket');
    else focusFirstInvalid(this.host.nativeElement);
  }
}
