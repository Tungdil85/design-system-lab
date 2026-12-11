import { AbstractControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, startWith } from 'rxjs';
import { TicketType } from '../../models/event';

export const TICKET_LABELS: Record<TicketType, string> = {
  standard: 'Standard',
  vip: 'VIP',
  student: 'Étudiant',
};

export const DIETS = [
  { label: 'Végétarien', value: 'vegetarian' },
  { label: 'Végétalien', value: 'vegan' },
  { label: 'Sans gluten', value: 'gluten-free' },
  { label: 'Halal', value: 'halal' },
  { label: 'Casher', value: 'kosher' },
];

export const COUNTRIES = [
  { label: 'France', value: 'FR' },
  { label: 'Belgique', value: 'BE' },
  { label: 'Suisse', value: 'CH' },
  { label: 'Luxembourg', value: 'LU' },
  { label: 'Canada', value: 'CA' },
  { label: 'Allemagne', value: 'DE' },
  { label: 'Espagne', value: 'ES' },
  { label: 'Italie', value: 'IT' },
];

export const labelOf = (options: { label: string; value: string }[], value: string | null | undefined) =>
  options.find((option) => option.value === value)?.label ?? '—';

/**
 * « Ce contrôle doit-il s'afficher en erreur ? » sous forme de SIGNAL (invalide ET touché).
 * Pour les composants dont `invalid` est un input manuel (ui-checkbox, ui-radiobutton, ui-select) :
 * en zoneless, lire `control.invalid` directement dans le template ne serait pas réactif.
 * À appeler dans un contexte d'injection (initialiseur de champ).
 */
export function showErrors(control: AbstractControl) {
  return toSignal(
    control.events.pipe(
      startWith(null),
      map(() => control.invalid && control.touched),
    ),
    { requireSync: true },
  );
}
