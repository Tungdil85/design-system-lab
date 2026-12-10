import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Button, ButtonSeverity, DslTheme, FieldError, FloatLabel, InputText, Message, MessageSeverity } from '@dsl/ui';

@Component({
  selector: 'app-components',
  imports: [Button, FieldError, FloatLabel, InputText, Message, ReactiveFormsModule],
  templateUrl: './components.html',
  styleUrl: './components.scss',
})
export class Components {
  protected readonly theme = inject(DslTheme);

  protected readonly buttonSeverities: ButtonSeverity[] = ['primary', 'secondary', 'success', 'danger'];
  protected readonly floatLabelVariants = ['over', 'on'] as const;
  protected readonly messageSeverities: MessageSeverity[] = ['info', 'success', 'warn', 'error'];

  /** Démo du loading : le bouton tourne 2 s puis revient. */
  protected readonly saving = signal(false);
  protected save() {
    this.saving.set(true);
    setTimeout(() => this.saving.set(false), 2000);
  }

  /** Démo du rouge automatique : requis + format email, rouge seulement une fois touché. */
  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });

  /** Démo floatlabel : un champ vide requis, un champ pré-rempli (le label doit flotter dès l'ouverture). */
  protected readonly flEmail = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  protected readonly flCity = new FormControl('Nantes', { nonNullable: true });
  protected fillCity() {
    // patchValue ne déclenche aucun évènement DOM : seul :placeholder-shown peut faire flotter le label.
    this.flCity.setValue(this.flCity.value ? '' : 'Lyon');
  }

  /** Démo ui-field-error : un mini-formulaire complet (floatlabel + inputtext + field-error + submit). */
  protected readonly signup = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
  });
  protected readonly signupDone = signal(false);
  protected onSignup() {
    this.signupDone.set(this.signup.valid);
  }

  /** Démo du type="submit" : compte les soumissions du formulaire. */
  protected readonly submits = signal(0);
  protected onSubmit(event: Event) {
    event.preventDefault();
    this.submits.update((n) => n + 1);
  }
}
