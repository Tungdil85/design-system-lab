import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { EventDetail } from '../../models/event';
import { RegistrationStep } from '../../models/registration';
import { registrationStepGuard } from './registration.guard';
import { MAX_COMPANIONS, RegistrationForm } from './registration-form';

const event: EventDetail = {
  id: 'e1',
  title: 'Évènement',
  date: '2027-01-01',
  city: 'Paris',
  prices: { standard: 200, vip: 450 },
  companionPrice: 80,
  workshops: [{ id: 'paid', title: 'Payant', price: 50, remaining: 10 }],
};

describe('RegistrationForm', () => {
  let registration: RegistrationForm;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [RegistrationForm, provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    registration = TestBed.inject(RegistrationForm);
    http = TestBed.inject(HttpTestingController);
  });

  const { participant, ticket, billing, summary } = (() => {
    // Accès typé aux groupes, réévalué dans chaque test via ces fonctions.
    return {
      participant: () => registration.form.controls.participant,
      ticket: () => registration.form.controls.ticket,
      billing: () => registration.form.controls.billing,
      summary: () => registration.form.controls.summary,
    };
  })();

  /** Remplit l'étape Participant SANS déclencher le validateur asynchrone (on le teste à part). */
  function fillParticipant(company = '') {
    const email = participant().controls.email;
    email.clearAsyncValidators();
    participant().setValue({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@exemple.fr', phone: '0612345678', company });
  }

  function fillTicket() {
    ticket().controls.ticket.setValue('standard');
  }

  function fillBilling() {
    billing().patchValue({ address: '1 rue', zip: '75001', city: 'Paris', country: 'FR' });
  }

  describe('champ conditionnel : carte étudiante', () => {
    it('désactivée par défaut (ni validée ni envoyée)', () => {
      expect(ticket().controls.studentCard.disabled).toBe(true);
      expect(registration.isStudent()).toBe(false);
    });

    it('billet étudiant → activée et requise ; autre billet → désactivée', () => {
      ticket().controls.ticket.setValue('student');
      expect(ticket().controls.studentCard.enabled).toBe(true);
      expect(ticket().valid).toBe(false);
      expect(registration.isStudent()).toBe(true);

      ticket().controls.ticket.setValue('vip');
      expect(ticket().controls.studentCard.disabled).toBe(true);
      expect(ticket().valid).toBe(true);
    });
  });

  describe('champs désactivés : « même adresse »', () => {
    it('coché → adresse, CP, ville, pays désactivés et l’étape devient valide', () => {
      expect(billing().valid).toBe(false);
      billing().controls.sameAddress.setValue(true);
      const { address, zip, city, country } = billing().controls;
      expect([address, zip, city, country].every((control) => control.disabled)).toBe(true);
      expect(billing().valid).toBe(true);
      expect(registration.sameAddress()).toBe(true);
    });

    it('décoché → réactivés', () => {
      billing().controls.sameAddress.setValue(true);
      billing().controls.sameAddress.setValue(false);
      expect(billing().controls.address.enabled).toBe(true);
      expect(billing().valid).toBe(false);
    });

    it('désactiver émet un évènement (ui-field-error efface l’erreur du champ)', () => {
      const statuses: string[] = [];
      billing().controls.address.statusChanges.subscribe((status) => statuses.push(status));
      billing().controls.sameAddress.setValue(true);
      expect(statuses).toContain('DISABLED');
    });
  });

  describe('validation inter-étapes : TVA', () => {
    it('entreprise renseignée à l’étape 1 → TVA requise à l’étape 3', () => {
      fillBilling();
      expect(billing().valid).toBe(true);

      participant().controls.company.setValue('ACME');
      expect(registration.hasCompany()).toBe(true);
      expect(billing().controls.vat.enabled).toBe(true);
      expect(billing().valid).toBe(false);

      billing().controls.vat.setValue('FR12345678901');
      expect(billing().valid).toBe(true);
    });

    it('entreprise effacée → TVA désactivée', () => {
      participant().controls.company.setValue('ACME');
      participant().controls.company.setValue('  ');
      expect(billing().controls.vat.disabled).toBe(true);
    });
  });

  describe('accompagnants (FormArray)', () => {
    it(`ajout jusqu'à ${MAX_COMPANIONS}, pas au-delà`, () => {
      for (let i = 0; i < MAX_COMPANIONS + 2; i++) registration.addCompanion();
      expect(ticket().controls.companions.length).toBe(MAX_COMPANIONS);
      expect(registration.companionCount()).toBe(MAX_COMPANIONS);
    });

    it('un accompagnant vide rend l’étape invalide ; le retirer la rend valide', () => {
      fillTicket();
      registration.addCompanion();
      expect(ticket().valid).toBe(false);
      registration.removeCompanion(0);
      expect(ticket().valid).toBe(true);
    });
  });

  describe('ateliers', () => {
    it('validateur de groupe : 4 ateliers refusés', () => {
      fillTicket();
      ticket().controls.workshops.setValue(['a', 'b', 'c', 'd']);
      expect(ticket().controls.workshops.hasError('maxSelection')).toBe(true);
    });
  });

  describe('étapes', () => {
    it('validSteps suit la validité de chaque étape', () => {
      expect(registration.validSteps()).toEqual({ participant: false, ticket: false, billing: false, summary: false });
      fillParticipant();
      fillTicket();
      expect(registration.validSteps()).toMatchObject({ participant: true, ticket: true, billing: false });
    });

    it('firstInvalidStepBefore : la première étape invalide avant la cible', () => {
      expect(registration.firstInvalidStepBefore('participant')).toBeNull();
      expect(registration.firstInvalidStepBefore('summary')).toBe('participant');
      fillParticipant();
      expect(registration.firstInvalidStepBefore('summary')).toBe('ticket');
      fillTicket();
      fillBilling();
      expect(registration.firstInvalidStepBefore('summary')).toBeNull();
    });

    it('isStepValid marque les champs touchés (pour afficher les erreurs)', async () => {
      expect(await registration.isStepValid('participant')).toBe(false);
      expect(participant().controls.firstName.touched).toBe(true);
    });

    it('isStepValid ATTEND le validateur asynchrone au lieu de refuser', async () => {
      vi.useFakeTimers();
      participant().patchValue({ firstName: 'Ada', lastName: 'L', phone: '0612345678' });
      participant().controls.email.setValue('ada@exemple.fr');
      expect(participant().pending).toBe(true);

      const result = registration.isStepValid('participant');
      vi.advanceTimersByTime(300);
      http.expectOne((request) => request.url === '/api/registrations/check-email').flush({ taken: false });
      vi.useRealTimers();

      expect(await result).toBe(true);
    });

    it('email déjà pris → étape invalide', async () => {
      vi.useFakeTimers();
      participant().controls.email.setValue('deja@inscrit.fr');
      vi.advanceTimersByTime(300);
      http.expectOne((request) => request.params.get('email') === 'deja@inscrit.fr').flush({ taken: true });
      vi.useRealTimers();
      expect(participant().controls.email.hasError('emailTaken')).toBe(true);
    });
  });

  describe('soumission', () => {
    it('total : billet + ateliers payants + accompagnants', () => {
      ticket().controls.ticket.setValue('student');
      ticket().controls.workshops.setValue(['paid']);
      registration.addCompanion();
      expect(registration.total(event)).toBe(100 + 50 + 80);
    });

    it('request : les champs désactivés ne sont pas envoyés', () => {
      fillParticipant();
      fillTicket();
      billing().controls.sameAddress.setValue(true);
      summary().controls.cgu.setValue(true);
      const request = registration.request(event);
      expect(request.options.studentCard).toBeUndefined();
      expect(request.billing).toEqual({ sameAddress: true });
      expect(request.total).toBe(200);
      expect(request.participant.firstName).toBe('Ada');
    });
  });

  describe('cycle de vie', () => {
    it('start : même évènement → brouillon conservé ; autre évènement → remis à zéro', () => {
      registration.start('e1');
      fillParticipant();
      registration.start('e1');
      expect(participant().controls.firstName.value).toBe('Ada');
      registration.start('e2');
      expect(participant().controls.firstName.value).toBe('');
    });

    it('complete : brouillon effacé, pays par défaut restauré, accompagnants vidés', () => {
      registration.start('e1');
      fillParticipant();
      registration.addCompanion();
      billing().controls.country.setValue('BE');
      registration.complete();
      expect(participant().controls.firstName.value).toBe('');
      expect(ticket().controls.companions.length).toBe(0);
      expect(billing().controls.country.value).toBe('FR');
      expect(registration.eventId()).toBeNull();
    });
  });

  describe('guard', () => {
    function runGuard(step: RegistrationStep) {
      const route = {
        data: { step },
        parent: { paramMap: convertToParamMap({ eventId: 'e1' }) },
      } as unknown as ActivatedRouteSnapshot;
      return TestBed.runInInjectionContext(() => registrationStepGuard(route, {} as RouterStateSnapshot));
    }

    it('laisse entrer sur la première étape', () => {
      expect(runGuard('participant')).toBe(true);
    });

    it('accès direct au récapitulatif sans étapes valides → redirigé vers la première invalide', () => {
      const result = runGuard('summary');
      expect(result).toBeInstanceOf(UrlTree);
      expect(String(result)).toBe('/events/e1/register/participant');
    });

    it('étapes précédentes valides → accès autorisé', () => {
      registration.start('e1');
      fillParticipant();
      fillTicket();
      fillBilling();
      expect(runGuard('summary')).toBe(true);
    });
  });
});
