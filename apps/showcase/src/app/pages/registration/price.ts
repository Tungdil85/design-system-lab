import { EventDetail, TicketType } from '../../models/event';

export interface PriceInput {
  ticket: TicketType | null;
  workshops: readonly string[];
  companions: number;
}

export interface PriceLine {
  label: string;
  amount: number;
}

/** Réduction étudiante : -50 % sur le billet (le billet étudiant est un billet standard à moitié prix). */
export const STUDENT_DISCOUNT = 0.5;

/**
 * Le détail du prix, ligne par ligne : billet + ateliers payants + accompagnants.
 * Une fonction PURE (pas d'Angular) : facile à tester, réutilisable telle quelle en phase 2 et 3.
 */
export function priceLines(event: EventDetail, input: PriceInput): PriceLine[] {
  const lines: PriceLine[] = [];

  if (input.ticket === 'standard') lines.push({ label: 'Billet standard', amount: event.prices.standard });
  if (input.ticket === 'vip') lines.push({ label: 'Billet VIP', amount: event.prices.vip });
  if (input.ticket === 'student') {
    lines.push({ label: 'Billet étudiant (-50 %)', amount: event.prices.standard * (1 - STUDENT_DISCOUNT) });
  }

  for (const id of input.workshops) {
    const workshop = event.workshops.find((w) => w.id === id);
    if (workshop && workshop.price > 0) lines.push({ label: `Atelier « ${workshop.title} »`, amount: workshop.price });
  }

  if (input.companions > 0) {
    lines.push({
      label: input.companions === 1 ? '1 accompagnant' : `${input.companions} accompagnants`,
      amount: input.companions * event.companionPrice,
    });
  }

  return lines;
}

export function totalPrice(event: EventDetail, input: PriceInput): number {
  return priceLines(event, input).reduce((sum, line) => sum + line.amount, 0);
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

/** 120 → « 120,00 € » (format français, espace insécable compris). */
export function formatEuros(amount: number): string {
  return euros.format(amount);
}
