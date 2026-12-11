import { EventDetail } from '../../models/event';
import { formatEuros, priceLines, totalPrice } from './price';

const event: EventDetail = {
  id: 'e',
  title: 'Évènement',
  date: '2027-01-01',
  city: 'Paris',
  prices: { standard: 200, vip: 450 },
  companionPrice: 80,
  workshops: [
    { id: 'free', title: 'Gratuit', price: 0, remaining: 10 },
    { id: 'paid', title: 'Payant', price: 50, remaining: 10 },
    { id: 'paid2', title: 'Payant 2', price: 40, remaining: 10 },
  ],
};

describe('prix', () => {
  it('billet seul', () => {
    expect(totalPrice(event, { ticket: 'standard', workshops: [], companions: 0 })).toBe(200);
    expect(totalPrice(event, { ticket: 'vip', workshops: [], companions: 0 })).toBe(450);
  });

  it('étudiant : -50 % sur le billet standard', () => {
    expect(totalPrice(event, { ticket: 'student', workshops: [], companions: 0 })).toBe(100);
  });

  it('billet + ateliers payants + accompagnants', () => {
    expect(totalPrice(event, { ticket: 'vip', workshops: ['free', 'paid', 'paid2'], companions: 2 })).toBe(
      450 + 50 + 40 + 2 * 80,
    );
  });

  it('la réduction étudiante ne s’applique QU’au billet', () => {
    expect(totalPrice(event, { ticket: 'student', workshops: ['paid'], companions: 1 })).toBe(100 + 50 + 80);
  });

  it('les ateliers gratuits et inconnus ne font pas de ligne', () => {
    const lines = priceLines(event, { ticket: 'standard', workshops: ['free', 'inconnu'], companions: 0 });
    expect(lines.map((line) => line.label)).toEqual(['Billet standard']);
  });

  it('pas de billet : rien à payer', () => {
    expect(priceLines(event, { ticket: null, workshops: [], companions: 0 })).toEqual([]);
  });

  it('libellés des accompagnants au singulier / pluriel', () => {
    expect(priceLines(event, { ticket: null, workshops: [], companions: 1 })[0].label).toBe('1 accompagnant');
    expect(priceLines(event, { ticket: null, workshops: [], companions: 3 })[0].label).toBe('3 accompagnants');
  });

  it('formatEuros : format français', () => {
    expect(formatEuros(1280.5).replace(/\s/g, ' ')).toBe('1 280,50 €');
  });
});
