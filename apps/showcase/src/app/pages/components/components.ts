import { JsonPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Button, ButtonSeverity, Checkbox, DslTheme, FieldError, FloatLabel, InputText, Message, MessageSeverity, provideErrorMessages, RadioButton, Select, Step, Stepper, ToastService, type ToastSeverity } from '@dsl/ui';

/**
 * Validateur de GROUPE pour des cases à cocher : au plus `max` valeurs cochées.
 * Clé d'erreur dédiée (et pas `maxlength`, dont le message parle de « caractères »).
 */
const maxSelection =
  (max: number): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    return Array.isArray(value) && value.length > max ? { maxSelection: { max, actual: value.length } } : null;
  };

@Component({
  selector: 'app-components',
  providers: [
    provideErrorMessages({ maxSelection: (error) => `${(error as { max: number }).max} ateliers maximum` }),
  ],
  imports: [Button, Checkbox, FieldError, FloatLabel, InputText, JsonPipe, Message, RadioButton, ReactiveFormsModule, Select, Step, Stepper],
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

  /** Démo checkbox en mode groupe : un seul contrôle, un tableau de valeurs, 2 ateliers maximum (validateur + message, pas d'annulation silencieuse). */
  protected readonly workshops = [
    { value: 'angular', label: 'Angular avancé' },
    { value: 'rxjs', label: 'RxJS en pratique' },
    { value: 'a11y', label: 'Accessibilité' },
    { value: 'signals', label: 'Signals & zoneless' },
  ];
  protected readonly workshopsControl = new FormControl<string[] | null>(['angular'], {
    validators: maxSelection(2),
  });

  /** Démo checkbox trueValue / falseValue : la même valeur envoyée à trois cases configurées différemment. */
  protected readonly anyValueSamples: unknown[] = [true, false, 'Y', 'N', 1, 0, null];
  protected readonly boolValue = new FormControl<unknown>(true);
  protected readonly ynValue = new FormControl<unknown>('N');
  protected readonly numValue = new FormControl<unknown>(1);
  protected setAllSamples(value: unknown) {
    for (const control of [this.boolValue, this.ynValue, this.numValue]) control.setValue(value);
  }

  /** Démo radiobutton : choix du billet, requis ; le formulaire montre l'erreur au submit. */
  protected readonly tickets = [
    { value: 'standard', label: 'Standard', price: '290 €' },
    { value: 'vip', label: 'VIP (dîner des speakers)', price: '590 €' },
    { value: 'student', label: 'Étudiant', price: '90 €' },
  ];
  protected readonly ticketForm = new FormGroup({
    ticket: new FormControl<string | null>(null, Validators.required),
  });
  protected readonly ticketDone = signal(false);
  protected onTicket() {
    this.ticketDone.set(this.ticketForm.valid);
  }
  protected toggleTickets() {
    const ticket = this.ticketForm.controls.ticket;
    if (ticket.disabled) ticket.enable();
    else ticket.disable();
  }

  /** Démo select : pays (objets, optionLabel + optionValue) dans un floatlabel, requis ; tailles (primitives). */
  protected readonly countries = [
    { code: 'fr', name: 'France' },
    { code: 'be', name: 'Belgique' },
    { code: 'ch', name: 'Suisse' },
    { code: 'ca', name: 'Canada' },
    { code: 'lu', name: 'Luxembourg' },
    { code: 'ma', name: 'Maroc' },
    { code: 'sn', name: 'Sénégal' },
  ];
  protected readonly shirtSizes = ['XS', 'S', 'M', 'L', 'XL'];
  protected readonly selectForm = new FormGroup({
    country: new FormControl<string | null>(null, Validators.required),
    size: new FormControl<string | null>('M'),
    diet: new FormControl<string | null>(null),
  });
  protected readonly selectDone = signal(false);
  protected onSelectSubmit() {
    this.selectDone.set(this.selectForm.valid);
  }

  /** Démo stepper : 3 étapes, mode linéaire, chaque étape « completed » quand son mini-formulaire est valide. */
  protected readonly wizardStep = signal<unknown>('who');
  protected readonly wizardLinear = signal(true);
  protected readonly wizard = new FormGroup({
    who: new FormGroup({ name: new FormControl('', { nonNullable: true, validators: Validators.required }) }),
    ticket: new FormGroup({ ticket: new FormControl<string | null>(null, Validators.required) }),
  });
  /** Signal mis à jour par les valueChanges : les inputs [completed] du stepper restent réactifs. */
  protected readonly wizardValid = signal({ who: false, ticket: false });
  constructor() {
    this.wizard.valueChanges.pipe(takeUntilDestroyed()).subscribe(() =>
      this.wizardValid.set({ who: this.wizard.controls.who.valid, ticket: this.wizard.controls.ticket.valid }),
    );
  }
  /** Avance seulement si l'étape est valide ; sinon affiche ses erreurs. */
  protected nextIfValid(group: FormGroup, next: () => void) {
    if (group.valid) next();
    else group.markAllAsTouched();
  }

  /** Démo toast : un bouton par severity, un sticky, et tout effacer. */
  protected readonly toast = inject(ToastService);
  protected readonly toastSeverities: ToastSeverity[] = ['info', 'success', 'warn', 'error'];
  protected showToast(severity: ToastSeverity) {
    this.toast.add({ severity, summary: `Notification ${severity}`, detail: 'Disparaît après 3 secondes (pause au survol).' });
  }
  protected submitWizard() {
    this.toast.add({
      severity: 'success',
      summary: 'Inscription envoyée',
      detail: `Merci ${this.wizard.controls.who.controls.name.value} !`,
    });
    this.wizard.reset();
    this.wizardStep.set('who');
  }

  /** Démo du type="submit" : compte les soumissions du formulaire. */
  protected readonly submits = signal(0);
  protected onSubmit(event: Event) {
    event.preventDefault();
    this.submits.update((n) => n + 1);
  }
}
