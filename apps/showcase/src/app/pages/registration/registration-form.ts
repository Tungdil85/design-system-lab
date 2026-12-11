import { httpResource } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { filter, firstValueFrom, map, startWith } from 'rxjs';
import { EventsApi } from '../../api/events-api';
import { EventDetail, TicketType } from '../../models/event';
import { RegistrationRequest, RegistrationStep, REGISTRATION_STEPS } from '../../models/registration';
import { totalPrice } from './price';
import {
  emailNotTaken,
  mustBeChecked,
  maxSelection,
  PHONE_PATTERN,
  STUDENT_CARD_PATTERN,
  VAT_PATTERN,
  ZIP_PATTERN,
} from './validators';

/** Un validateur « format » avec SA clé d'erreur (et donc son propre message), plutôt que le `pattern` générique. */
const format =
  (regex: RegExp, key: string): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null =>
    !control.value || regex.test(String(control.value).trim()) ? null : { [key]: true };

const text = (validators: ValidatorFn[] = []) => new FormControl('', { nonNullable: true, validators });

export const MAX_WORKSHOPS = 3;
export const MAX_COMPANIONS = 3;

function companionGroup() {
  return new FormGroup({
    name: text([Validators.required]),
    email: text([Validators.required, Validators.email]),
  });
}

/**
 * L'état du wizard d'inscription : UN FormGroup pour les 4 étapes.
 *
 * Fourni au niveau de la ROUTE du wizard (`providers` dans registration.routes.ts) : il survit aux changements
 * d'étape (chaque étape est une route), il est partagé par les 4 pages, le stepper de la coquille et le guard.
 * (En phase 3, c'est exactement le rôle que prendra le RegistrationWizardStore.)
 *
 * Les règles DYNAMIQUES (champ conditionnel, champs désactivés, validation inter-étapes) sont branchées ici,
 * une fois, sur les valueChanges : les pages n'ont plus qu'à afficher.
 */
@Injectable()
export class RegistrationForm {
  private readonly api = inject(EventsApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = new FormGroup({
    participant: new FormGroup({
      firstName: text([Validators.required]),
      lastName: text([Validators.required]),
      // updateOn 'blur' : le validateur asynchrone (requête réseau) ne part pas à chaque frappe.
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email],
        asyncValidators: [emailNotTaken((email) => this.api.isEmailTaken(email))],
        updateOn: 'blur',
      }),
      phone: text([Validators.required, format(PHONE_PATTERN, 'phone')]),
      company: text(),
    }),
    ticket: new FormGroup({
      ticket: new FormControl<TicketType | null>(null, Validators.required),
      // Désactivé tant que le billet n'est pas « étudiant » : un contrôle désactivé n'est ni validé ni envoyé.
      studentCard: new FormControl(
        { value: '', disabled: true },
        { nonNullable: true, validators: [Validators.required, format(STUDENT_CARD_PATTERN, 'studentCard')] },
      ),
      workshops: new FormControl<string[]>([], { nonNullable: true, validators: [maxSelection(MAX_WORKSHOPS)] }),
      diet: new FormControl<string | null>(null),
      companions: new FormArray<ReturnType<typeof companionGroup>>([]),
    }),
    billing: new FormGroup({
      sameAddress: new FormControl(false, { nonNullable: true }),
      address: text([Validators.required]),
      zip: text([Validators.required, format(ZIP_PATTERN, 'zip')]),
      city: text([Validators.required]),
      // nonNullable : reset() remet 'FR' (et pas null).
      country: new FormControl<string | null>('FR', { nonNullable: true, validators: Validators.required }),
      // Activé seulement si une entreprise est renseignée à l'étape 1 : validation INTER-ÉTAPES.
      vat: new FormControl({ value: '', disabled: true }, {
        nonNullable: true,
        validators: [Validators.required, format(VAT_PATTERN, 'vat')],
      }),
    }),
    summary: new FormGroup({
      cgu: new FormControl(false, { nonNullable: true, validators: mustBeChecked }),
    }),
  });

  // --- L'évènement ------------------------------------------------------------------------
  readonly eventId = signal<string | null>(null);
  /** Rechargé automatiquement quand eventId change (httpResource passe par HttpClient, donc par l'intercepteur). */
  readonly eventResource = httpResource<EventDetail>(() => {
    const id = this.eventId();
    return id ? `/api/events/${encodeURIComponent(id)}` : undefined;
  });
  readonly event = computed(() => (this.eventResource.hasValue() ? this.eventResource.value() : null));

  // --- États lisibles par les templates (zoneless : des SIGNAUX, pas des lectures de form.status) ---
  private readonly snapshot = toSignal(
    this.form.events.pipe(
      startWith(null),
      map(() => ({
        participant: this.form.controls.participant.valid,
        ticket: this.form.controls.ticket.valid,
        billing: this.form.controls.billing.valid,
        summary: this.form.controls.summary.valid,
      })),
    ),
    { requireSync: true },
  );
  /** Étapes valides : alimente [completed] du stepper. */
  readonly validSteps = computed<Record<RegistrationStep, boolean>>(() => this.snapshot());

  readonly isStudent = signal(false);
  readonly hasCompany = signal(false);
  readonly sameAddress = signal(false);
  readonly companionCount = signal(0);

  /** Posé par navigate() : la page d'arrivée donne alors le focus à son titre (sinon il serait perdu). */
  focusHeadingOnArrival = false;

  constructor() {
    const { participant, ticket, billing } = this.form.controls;

    // Champ CONDITIONNEL : n° de carte étudiante requis seulement pour un billet étudiant.
    this.watch(ticket.controls.ticket, (type) => {
      const student = type === 'student';
      this.isStudent.set(student);
      this.toggle(ticket.controls.studentCard, student);
    });

    // Champs DÉSACTIVÉS conditionnellement : « même adresse » → l'adresse de facturation n'est plus saisie.
    this.watch(billing.controls.sameAddress, (same) => {
      this.sameAddress.set(same);
      for (const control of [billing.controls.address, billing.controls.zip, billing.controls.city, billing.controls.country]) {
        this.toggle(control, !same);
      }
    });

    // Validation INTER-ÉTAPES : la TVA (étape 3) dépend de l'entreprise (étape 1).
    this.watch(participant.controls.company, (company) => {
      const filled = company.trim() !== '';
      this.hasCompany.set(filled);
      this.toggle(billing.controls.vat, filled);
    });

    this.watch(ticket.controls.companions, (companions) => this.companionCount.set(companions.length));
  }

  // --- Cycle de vie ----------------------------------------------------------------------------

  /** Appelé par le guard à l'entrée du wizard : nouvel évènement → formulaire vierge. */
  start(eventId: string) {
    if (this.eventId() === eventId) return;
    this.reset();
    this.eventId.set(eventId);
  }

  reset() {
    this.form.reset();
    this.form.controls.ticket.controls.companions.clear();
  }

  /** Inscription confirmée : brouillon effacé, la prochaine visite repart d'un formulaire vierge. */
  complete() {
    this.reset();
    this.eventId.set(null);
  }

  // --- Étapes ----------------------------------------------------------------------------------

  /** La première étape invalide AVANT `step` (null si tout ce qui précède est valide) : c'est la règle du guard. */
  firstInvalidStepBefore(step: RegistrationStep): RegistrationStep | null {
    const index = REGISTRATION_STEPS.indexOf(step);
    return REGISTRATION_STEPS.slice(0, index).find((s) => !this.form.controls[s].valid) ?? null;
  }

  /**
   * Valide une étape avant d'avancer. Si un validateur ASYNCHRONE tourne encore (email en cours de
   * vérification), on attend sa réponse au lieu de refuser (PENDING n'est ni valide ni invalide).
   */
  async isStepValid(step: RegistrationStep): Promise<boolean> {
    const group = this.form.controls[step];
    group.markAllAsTouched();
    if (group.pending) {
      await firstValueFrom(group.statusChanges.pipe(filter((status) => status !== 'PENDING')));
    }
    return group.valid;
  }

  /**
   * Va à une étape. `moveFocus` (par défaut) : la page d'arrivée donne le focus à son titre — sinon, le bouton
   * « Suivant » ayant disparu avec l'ancienne page, le focus retomberait sur <body>.
   */
  navigate(step: RegistrationStep, { moveFocus = true } = {}) {
    this.focusHeadingOnArrival = moveFocus;
    return this.router.navigate(['/events', this.eventId(), 'register', step]);
  }

  // --- Accompagnants (FormArray) -------------------------------------------------------------

  addCompanion() {
    const companions = this.form.controls.ticket.controls.companions;
    if (companions.length < MAX_COMPANIONS) companions.push(companionGroup());
  }

  removeCompanion(index: number) {
    this.form.controls.ticket.controls.companions.removeAt(index);
  }

  // --- Soumission ------------------------------------------------------------------------------

  /** Le prix total, calculé à partir de l'état courant (fonction pure, voir price.ts). */
  total(event: EventDetail): number {
    const { ticket, workshops, companions } = this.form.controls.ticket.getRawValue();
    return totalPrice(event, { ticket, workshops, companions: companions.length });
  }

  /** La requête envoyée au serveur. `value` (et pas getRawValue) : les champs désactivés n'y figurent pas. */
  request(event: EventDetail): RegistrationRequest {
    const { participant, ticket, billing } = this.form.getRawValue();
    const value = this.form.value;
    return {
      eventId: event.id,
      participant,
      options: { ...ticket, studentCard: value.ticket?.studentCard },
      billing: { ...value.billing, sameAddress: billing.sameAddress },
      total: this.total(event),
    };
  }

  // --- Outils ----------------------------------------------------------------------------------

  /** Applique `apply` à la valeur courante puis à chaque changement, jusqu'à la destruction du service. */
  private watch<T>(control: AbstractControl<T>, apply: (value: T) => void) {
    control.valueChanges
      .pipe(startWith(control.value), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => apply(value));
  }

  /**
   * Active ou désactive un contrôle, AVEC émission d'évènements : ui-field-error (qui écoute control.events)
   * efface ainsi l'erreur d'un champ qui vient d'être désactivé. Pas de boucle : les règles du constructeur
   * écoutent d'autres contrôles que ceux qu'elles basculent.
   */
  private toggle(control: AbstractControl, enabled: boolean) {
    if (enabled && control.disabled) control.enable();
    if (!enabled && control.enabled) control.disable();
  }
}
