import { httpResource } from '@angular/common/http';
import { ApplicationRef, computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import {
  apply,
  applyEach,
  debounce,
  disabled,
  email,
  type FieldContext,
  form,
  hidden,
  maxLength,
  pattern,
  required,
  schema,
  validate,
  validateHttp,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { EventDetail, TicketType } from '../../models/event';
import { Participant, RegistrationRequest, RegistrationStep, REGISTRATION_STEPS } from '../../models/registration';
import { totalPrice } from '../registration/price';
import { PHONE_PATTERN, STUDENT_CARD_PATTERN, VAT_PATTERN, ZIP_PATTERN } from '../registration/validators';

export const MAX_WORKSHOPS = 3;
export const MAX_COMPANIONS = 3;

// --- Le MODÈLE : un simple objet, qui a la forme de l'UI ---------------------------------------
// (En Reactive Forms, cette forme était implicite dans l'arbre de FormGroup / FormControl.)

export interface WorkshopChoice {
  id: string;
  selected: boolean;
}

export interface CompanionModel {
  name: string;
  email: string;
}

export interface TicketModel {
  ticket: TicketType | null;
  studentCard: string;
  /** Un booléen par atelier (et plus un tableau d'ids) : chaque case est un `FormCheckboxControl` binaire. */
  workshops: WorkshopChoice[];
  diet: string | null;
  companions: CompanionModel[];
}

export interface BillingModel {
  sameAddress: boolean;
  address: string;
  zip: string;
  city: string;
  country: string | null;
  vat: string;
}

export interface RegistrationModel {
  participant: Participant;
  ticket: TicketModel;
  billing: BillingModel;
  summary: { cgu: boolean };
}

/** Un modèle vierge. Les ateliers dépendent de l'évènement : une case décochée par atelier. */
export function emptyRegistration(event?: EventDetail | null): RegistrationModel {
  return {
    participant: { firstName: '', lastName: '', email: '', phone: '', company: '' },
    ticket: {
      ticket: null,
      studentCard: '',
      workshops: (event?.workshops ?? []).map((workshop) => ({ id: workshop.id, selected: false })),
      diet: null,
      companions: [],
    },
    billing: { sameAddress: false, address: '', zip: '', city: '', country: 'FR', vat: '' },
    summary: { cgu: false },
  };
}

// --- Le SCHÉMA : un par étape, composés avec `apply` ------------------------------------------
// (En Reactive Forms : les validateurs passés à chaque FormControl + les abonnements du constructeur.)

export const participantSchema = schema<Participant>((p) => {
  required(p.firstName, { message: 'Ce champ est requis' });
  required(p.lastName, { message: 'Ce champ est requis' });

  required(p.email, { message: 'Ce champ est requis' });
  email(p.email, { message: 'Adresse email invalide' });
  // Équivalent de `updateOn: 'blur'` + `timer(300)` : le modèle n'est écrit que 300 ms après la dernière frappe
  // (ou au blur), donc la requête ci-dessous ne part pas à chaque touche.
  debounce(p.email, 300);
  // Validateur ASYNCHRONE : ne part que si les règles synchrones passent ; pendant la requête, `pending()`.
  validateHttp(p.email, {
    request: ({ value }) => {
      const mail = value().trim();
      return mail ? { url: '/api/registrations/check-email', params: { email: mail } } : undefined;
    },
    onSuccess: (response: { taken: boolean }) =>
      response.taken ? { kind: 'emailTaken', message: 'Cet email est déjà inscrit à cet évènement' } : undefined,
    // Erreur réseau : on ne bloque pas l'inscription pour autant ; le serveur tranchera à la soumission.
    onError: () => undefined,
  });

  required(p.phone, { message: 'Ce champ est requis' });
  pattern(p.phone, PHONE_PATTERN, { message: 'Numéro invalide (ex. 06 12 34 56 78)' });
});

export const ticketSchema = schema<TicketModel>((t) => {
  required(t.ticket, { message: 'Ce champ est requis' });

  // Champ CONDITIONNEL : caché (donc ni validé, ni affiché) tant que le billet n'est pas « étudiant ».
  hidden(t.studentCard, { when: ({ valueOf }) => valueOf(t.ticket) !== 'student' });
  required(t.studentCard, { message: 'Ce champ est requis' });
  pattern(t.studentCard, STUDENT_CARD_PATTERN, { message: 'N° de carte invalide (8 à 12 lettres ou chiffres)' });

  // Validateur DE GROUPE : une règle sur le tableau entier (pas sur chaque case).
  validate(t.workshops, ({ value }) =>
    value().filter((workshop) => workshop.selected).length > MAX_WORKSHOPS
      ? { kind: 'maxSelection', message: `${MAX_WORKSHOPS} ateliers maximum` }
      : undefined,
  );

  // TABLEAU DYNAMIQUE : les règles s'appliquent à chaque accompagnant, présent ou futur.
  applyEach(t.companions, (c) => {
    required(c.name, { message: 'Ce champ est requis' });
    required(c.email, { message: 'Ce champ est requis' });
    email(c.email, { message: 'Adresse email invalide' });
  });
  maxLength(t.companions, MAX_COMPANIONS, { message: `${MAX_COMPANIONS} accompagnants maximum` });
});

export const billingSchema = schema<BillingModel>((b) => {
  // Champs DÉSACTIVÉS conditionnellement (« même adresse ») : visibles, mais ni validés ni à saisir.
  const whenSameAddress = { when: ({ valueOf }: FieldContext<unknown>) => valueOf(b.sameAddress) };
  disabled(b.address, whenSameAddress);
  disabled(b.zip, whenSameAddress);
  disabled(b.city, whenSameAddress);
  disabled(b.country, whenSameAddress);

  required(b.address, { message: 'Ce champ est requis' });
  required(b.zip, { message: 'Ce champ est requis' });
  pattern(b.zip, ZIP_PATTERN, { message: 'Code postal invalide (5 chiffres)' });
  required(b.city, { message: 'Ce champ est requis' });
  required(b.country, { message: 'Ce champ est requis' });

  required(b.vat, { message: 'Ce champ est requis' });
  pattern(b.vat, VAT_PATTERN, { message: 'N° de TVA invalide (ex. FR12345678901)' });
});

/** Le schéma complet. Une règle INTER-ÉTAPES ne peut vivre que là : `billingSchema` ne voit que la facturation. */
export const registrationSchema = schema<RegistrationModel>((f) => {
  apply(f.participant, participantSchema);
  apply(f.ticket, ticketSchema);
  apply(f.billing, billingSchema);

  // Validation INTER-ÉTAPES : la TVA (étape 3) n'existe que si une entreprise est renseignée (étape 1).
  hidden(f.billing.vat, { when: ({ valueOf }) => valueOf(f.participant.company).trim() === '' });

  // `required` sur un booléen : `false` compte comme vide (plus besoin d'un validateur `mustBeChecked`).
  required(f.summary.cgu, { message: 'Vous devez accepter les conditions générales' });
});

// --- En bordure : vers l'API -------------------------------------------------------------------

export function selectedWorkshops(ticket: TicketModel): string[] {
  return ticket.workshops.filter((workshop) => workshop.selected).map((workshop) => workshop.id);
}

export function registrationTotal(event: EventDetail, model: RegistrationModel): number {
  const { ticket, companions } = model.ticket;
  return totalPrice(event, { ticket, workshops: selectedWorkshops(model.ticket), companions: companions.length });
}

/**
 * Le modèle (forme de l'UI) → la requête (forme de l'API, IDENTIQUE à la version Reactive Forms).
 * Là-bas, `form.value` omettait d'office les contrôles désactivés ; ici, le modèle garde tout : c'est à nous de
 * ne pas envoyer ce qui est caché ou désactivé.
 */
export function toRequest(event: EventDetail, model: RegistrationModel): RegistrationRequest {
  const { participant, ticket, billing } = model;
  const hasCompany = participant.company.trim() !== '';
  return {
    eventId: event.id,
    participant,
    options: {
      ticket: ticket.ticket,
      studentCard: ticket.ticket === 'student' ? ticket.studentCard : undefined,
      workshops: selectedWorkshops(ticket),
      diet: ticket.diet,
      companions: ticket.companions,
    },
    billing: {
      sameAddress: billing.sameAddress,
      ...(billing.sameAddress ? {} : { address: billing.address, zip: billing.zip, city: billing.city, country: billing.country }),
      ...(hasCompany ? { vat: billing.vat } : {}),
    },
    total: registrationTotal(event, model),
  };
}

/**
 * L'état du wizard d'inscription, version SIGNAL FORMS : UN signal pour les 4 étapes, décoré par un schéma.
 *
 * Même rôle et même place que la version Reactive Forms (`../registration/registration-form.ts`) : fourni au
 * niveau de la ROUTE du wizard, partagé par la coquille, les 4 pages et le guard.
 *
 * La différence de fond : là-bas, le FormGroup POSSÈDE l'état et les règles dynamiques sont des abonnements à
 * valueChanges qui activent / désactivent des contrôles. Ici, l'état est `model` (un signal), et les règles
 * dynamiques sont DÉCLARÉES dans le schéma : `hidden`, `disabled`, `validate`… recalculés tout seuls.
 */
@Injectable()
export class RegistrationForm {
  private readonly router = inject(Router);
  private readonly appRef = inject(ApplicationRef);

  readonly model = signal<RegistrationModel>(emptyRegistration());
  readonly form = form(this.model, registrationSchema);

  // --- L'évènement ------------------------------------------------------------------------
  readonly eventId = signal<string | null>(null);
  /** Rechargé automatiquement quand eventId change (httpResource passe par HttpClient, donc par l'intercepteur). */
  readonly eventResource = httpResource<EventDetail>(() => {
    const id = this.eventId();
    return id ? `/api/events/${encodeURIComponent(id)}` : undefined;
  });
  readonly event = computed(() => (this.eventResource.hasValue() ? this.eventResource.value() : null));

  // --- États lisibles par les templates : de simples COMPUTED (plus de toSignal sur form.events) ---
  /** Étapes valides : alimente [completed] du stepper. */
  readonly validSteps = computed<Record<RegistrationStep, boolean>>(() => ({
    participant: this.form.participant().valid(),
    ticket: this.form.ticket().valid(),
    billing: this.form.billing().valid(),
    summary: this.form.summary().valid(),
  }));

  // (En Reactive Forms : 4 signaux tenus à jour à la main par des abonnements.)
  readonly isStudent = computed(() => this.model().ticket.ticket === 'student');
  readonly hasCompany = computed(() => this.model().participant.company.trim() !== '');
  readonly sameAddress = computed(() => this.model().billing.sameAddress);
  readonly companionCount = computed(() => this.model().ticket.companions.length);

  /** Posé par navigate() : la page d'arrivée donne alors le focus à son titre (sinon il serait perdu). */
  focusHeadingOnArrival = false;

  constructor() {
    // Les ateliers viennent de l'évènement : une case par atelier, dès que l'évènement est chargé.
    effect(() => {
      const event = this.event();
      if (!event) return;
      untracked(() => {
        const ids = this.model().ticket.workshops.map((workshop) => workshop.id);
        if (ids.join() === event.workshops.map((workshop) => workshop.id).join()) return;
        this.model.update((m) => ({ ...m, ticket: { ...m.ticket, workshops: emptyRegistration(event).ticket.workshops } }));
      });
    });
  }

  // --- Cycle de vie ----------------------------------------------------------------------------

  /** Appelé par le guard à l'entrée du wizard : nouvel évènement → formulaire vierge. */
  start(eventId: string) {
    if (this.eventId() === eventId) return;
    this.reset();
    this.eventId.set(eventId);
  }

  /** Repartir de zéro = remettre le SIGNAL à zéro (et l'état touched / dirty du formulaire). */
  reset() {
    this.model.set(emptyRegistration(this.event()));
    this.form().reset();
  }

  /** Inscription confirmée : brouillon effacé, la prochaine visite repart d'un formulaire vierge. */
  complete() {
    this.eventId.set(null);
    this.reset();
  }

  // --- Étapes ----------------------------------------------------------------------------------

  /** La première étape invalide AVANT `step` (null si tout ce qui précède est valide) : c'est la règle du guard. */
  firstInvalidStepBefore(step: RegistrationStep): RegistrationStep | null {
    const index = REGISTRATION_STEPS.indexOf(step);
    return REGISTRATION_STEPS.slice(0, index).find((s) => !this.form[s]().valid()) ?? null;
  }

  /**
   * Valide une étape avant d'avancer. Si une vérification ASYNCHRONE tourne (email), on attend sa réponse.
   *
   * Piège : juste après une saisie, la nouvelle requête de `validateHttp` n'est pas encore partie — l'ancienne
   * erreur est encore là et le champ n'est PAS `pending`. `whenStable()` attend que l'app se stabilise,
   * requêtes HTTP en cours comprises. (En Reactive Forms : `statusChanges` + `firstValueFrom`.)
   */
  async isStepValid(step: RegistrationStep): Promise<boolean> {
    const field = this.form[step];
    field().markAsTouched();
    await this.appRef.whenStable();
    return field().valid();
  }

  /**
   * Après un « Suivant » refusé : focus sur le premier champ en erreur de l'étape. Plus de sélecteur CSS
   * `.ng-invalid` à maintenir : l'état connaît ses erreurs ET le contrôle lié à chaque champ.
   */
  focusFirstInvalid(step: RegistrationStep) {
    this.form[step]().errorSummary()[0]?.fieldTree().focusBoundControl();
  }

  /**
   * Va à une étape. `moveFocus` (par défaut) : la page d'arrivée donne le focus à son titre — sinon, le bouton
   * « Suivant » ayant disparu avec l'ancienne page, le focus retomberait sur <body>.
   */
  navigate(step: RegistrationStep, { moveFocus = true } = {}) {
    this.focusHeadingOnArrival = moveFocus;
    return this.router.navigate(['/events', this.eventId(), 'register-signals', step]);
  }

  // --- Accompagnants : on modifie le TABLEAU du modèle, le formulaire suit ---------------------

  addCompanion() {
    if (this.companionCount() >= MAX_COMPANIONS) return;
    this.model.update((m) => ({
      ...m,
      ticket: { ...m.ticket, companions: [...m.ticket.companions, { name: '', email: '' }] },
    }));
  }

  removeCompanion(index: number) {
    this.model.update((m) => ({
      ...m,
      ticket: { ...m.ticket, companions: m.ticket.companions.filter((_, i) => i !== index) },
    }));
  }

  // --- Soumission ------------------------------------------------------------------------------

  /** Le prix total, calculé à partir de l'état courant (fonction pure, voir price.ts). */
  total(event: EventDetail): number {
    return registrationTotal(event, this.model());
  }

  /** La requête envoyée au serveur. */
  request(event: EventDetail): RegistrationRequest {
    return toRequest(event, this.model());
  }
}
