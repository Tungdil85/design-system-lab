import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { EventDetail } from '../../models/event';
import { emptyRegistration, RegistrationModel, registrationSchema, toRequest } from './registration-form';

const EVENT: EventDetail = {
  id: 'ng',
  title: 'NG',
  date: '2027-03-18',
  city: 'Paris',
  prices: { standard: 200, vip: 500 },
  companionPrice: 80,
  workshops: [
    { id: 'signals', title: 'Signals', price: 0, remaining: 30 },
    { id: 'forms', title: 'Forms', price: 50, remaining: 12 },
    { id: 'a11y', title: 'A11y', price: 50, remaining: 8 },
    { id: 'nx', title: 'Nx', price: 40, remaining: 20 },
  ],
};

/** Un modèle valide de bout en bout (sauf ce que chaque test modifie). */
function validModel(): RegistrationModel {
  const model = emptyRegistration(EVENT);
  return {
    participant: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', phone: '0612345678', company: '' },
    ticket: { ...model.ticket, ticket: 'standard' },
    billing: { ...model.billing, address: '1 rue X', zip: '75001', city: 'Paris' },
    summary: { cgu: true },
  };
}

function setup(model = validModel()) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const state = signal(model);
  const f = TestBed.runInInjectionContext(() => form(state, registrationSchema));
  const patch = (fn: (m: RegistrationModel) => RegistrationModel) => state.update(fn);
  return { state, f, patch };
}

describe('registrationSchema (Signal Forms)', () => {
  it('emptyRegistration : une case décochée par atelier de l\'évènement', () => {
    expect(emptyRegistration(EVENT).ticket.workshops).toEqual([
      { id: 'signals', selected: false },
      { id: 'forms', selected: false },
      { id: 'a11y', selected: false },
      { id: 'nx', selected: false },
    ]);
  });

  it('un modèle vierge est invalide à chaque étape', () => {
    const { f } = setup(emptyRegistration(EVENT));
    expect(f.participant().invalid()).toBe(true);
    expect(f.ticket().invalid()).toBe(true);
    expect(f.billing().invalid()).toBe(true);
  });

  it('carte étudiante : cachée (donc non validée) sauf pour un billet étudiant', () => {
    const { f, patch } = setup();
    expect(f.ticket.studentCard().hidden()).toBe(true);
    expect(f.ticket().valid()).toBe(true);

    patch((m) => ({ ...m, ticket: { ...m.ticket, ticket: 'student' } }));
    expect(f.ticket.studentCard().hidden()).toBe(false);
    expect(f.ticket.studentCard().errors()[0]?.kind).toBe('required');

    patch((m) => ({ ...m, ticket: { ...m.ticket, studentCard: 'ETU12345' } }));
    expect(f.ticket().valid()).toBe(true);
  });

  it('ateliers : 3 maximum (règle sur le tableau entier)', () => {
    const { f, patch } = setup();
    const select = (n: number) =>
      patch((m) => ({
        ...m,
        ticket: { ...m.ticket, workshops: m.ticket.workshops.map((w, i) => ({ ...w, selected: i < n })) },
      }));
    select(3);
    expect(f.ticket.workshops().valid()).toBe(true);
    select(4);
    expect(f.ticket.workshops().errors()[0]?.kind).toBe('maxSelection');
  });

  it('accompagnants : chaque ligne est validée (applyEach)', () => {
    const { f, patch } = setup();
    patch((m) => ({ ...m, ticket: { ...m.ticket, companions: [{ name: '', email: 'x' }] } }));
    expect(f.ticket.companions[0].name().errors()[0]?.kind).toBe('required');
    expect(f.ticket.companions[0].email().errors()[0]?.kind).toBe('email');
  });

  it('« même adresse » : adresse, CP, ville et pays désactivés, donc plus validés', () => {
    const { f, patch } = setup();
    patch((m) => ({ ...m, billing: { ...m.billing, address: '', zip: '' } }));
    expect(f.billing().valid()).toBe(false);

    patch((m) => ({ ...m, billing: { ...m.billing, sameAddress: true } }));
    expect(f.billing.address().disabled()).toBe(true);
    expect(f.billing.country().disabled()).toBe(true);
    expect(f.billing().valid()).toBe(true);
  });

  it('TVA : règle INTER-ÉTAPES, requise seulement si une entreprise est saisie à l\'étape 1', () => {
    const { f, patch } = setup();
    expect(f.billing.vat().hidden()).toBe(true);
    expect(f.billing().valid()).toBe(true);

    patch((m) => ({ ...m, participant: { ...m.participant, company: 'Analytical' } }));
    expect(f.billing.vat().hidden()).toBe(false);
    expect(f.billing().valid()).toBe(false);

    patch((m) => ({ ...m, billing: { ...m.billing, vat: 'FR12345678901' } }));
    expect(f.billing().valid()).toBe(true);
  });

  it('CGU : false compte comme vide (required)', () => {
    const { f, patch } = setup();
    patch((m) => ({ ...m, summary: { cgu: false } }));
    expect(f.summary.cgu().errors()[0]?.message).toBe('Vous devez accepter les conditions générales');
  });
});

describe('toRequest (conversion EN BORDURE, vers la forme de l\'API)', () => {
  it('ateliers : booléens → tableau d\'ids ; pas de carte étudiante ni de TVA si non concernés', () => {
    const model = validModel();
    model.ticket.workshops = model.ticket.workshops.map((w) => ({ ...w, selected: w.id !== 'signals' }));
    model.ticket.studentCard = 'reste dans le modèle';
    model.billing.vat = 'reste aussi';

    const request = toRequest(EVENT, model);
    expect(request.options.workshops).toEqual(['forms', 'a11y', 'nx']);
    expect(request.options.studentCard).toBeUndefined();
    expect(request.billing).toEqual({ sameAddress: false, address: '1 rue X', zip: '75001', city: 'Paris', country: 'FR' });
    expect(request.total).toBe(200 + 50 + 50 + 40);
  });

  it('même adresse + entreprise : pas d\'adresse envoyée, mais la TVA oui', () => {
    const model = validModel();
    model.participant.company = 'Analytical';
    model.billing = { ...model.billing, sameAddress: true, vat: 'FR12345678901' };
    expect(toRequest(EVENT, model).billing).toEqual({ sameAddress: true, vat: 'FR12345678901' });
  });

  it('billet étudiant : la carte est envoyée', () => {
    const model = validModel();
    model.ticket = { ...model.ticket, ticket: 'student', studentCard: 'ETU12345' };
    expect(toRequest(EVENT, model).options.studentCard).toBe('ETU12345');
  });
});
