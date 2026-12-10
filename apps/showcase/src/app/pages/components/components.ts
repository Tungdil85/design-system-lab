import { JsonPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Button, ButtonSeverity, Checkbox, DslTheme, FieldError, FloatLabel, InputText, Message, MessageSeverity } from '@dsl/ui';

@Component({
  selector: 'app-components',
  imports: [Button, Checkbox, FieldError, FloatLabel, InputText, JsonPipe, Message, ReactiveFormsModule],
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

  /** Démo checkbox (binary) : CGU obligatoires (requiredTrue), newsletter facultative, une case désactivée par le contrôle. */
  protected readonly consent = new FormGroup({
    cgu: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue }),
    newsletter: new FormControl(true, { nonNullable: true }),
    sms: new FormControl({ value: false, disabled: true }, { nonNullable: true }),
  });
  protected readonly consentDone = signal(false);
  protected onConsent() {
    this.consent.markAllAsTouched();
    this.consentDone.set(this.consent.valid);
  }
  protected toggleSms() {
    const sms = this.consent.controls.sms;
    if (sms.disabled) sms.enable();
    else sms.disable();
  }

  /** Démo checkbox en mode groupe : un seul contrôle, un tableau de valeurs, 2 ateliers maximum. */
  protected readonly workshops = [
    { value: 'angular', label: 'Angular avancé' },
    { value: 'rxjs', label: 'RxJS en pratique' },
    { value: 'a11y', label: 'Accessibilité' },
    { value: 'signals', label: 'Signals & zoneless' },
  ];
  protected readonly workshopsControl = new FormControl<string[] | null>(['angular']);
  constructor() {
    this.workshopsControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      if (value && value.length > 2) this.workshopsControl.setValue(value.slice(0, 2));
    });
  }

  /** Démo checkbox trueValue / falseValue : la même valeur envoyée à trois cases configurées différemment. */
  protected readonly anyValueSamples: unknown[] = [true, false, 'Y', 'N', 1, 0, null];
  protected readonly boolValue = new FormControl<unknown>(true);
  protected readonly ynValue = new FormControl<unknown>('N');
  protected readonly numValue = new FormControl<unknown>(1);
  protected setAllSamples(value: unknown) {
    for (const control of [this.boolValue, this.ynValue, this.numValue]) control.setValue(value);
  }

  /** Démo du type="submit" : compte les soumissions du formulaire. */
  protected readonly submits = signal(0);
  protected onSubmit(event: Event) {
    event.preventDefault();
    this.submits.update((n) => n + 1);
  }
}
