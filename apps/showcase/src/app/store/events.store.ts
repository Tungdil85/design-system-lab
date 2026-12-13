import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { EventsApi } from '../api/events-api';
import { EventSummary } from '../models/event';

/** L'état du store : uniquement des données sérialisables, jamais de signaux ni de services. */
export interface EventsState {
  events: EventSummary[];
  /** Texte de recherche (titre). '' = pas de recherche. */
  query: string;
  /** Ville choisie. null = toutes les villes. */
  city: string | null;
  isLoading: boolean;
  error: string | null;
}

export const initialEventsState: EventsState = {
  events: [],
  query: '',
  city: null,
  isLoading: false,
  error: null,
};

/**
 * L'état de la page « Évènements ».
 *
 * - `withState` : chaque propriété devient un signal en lecture seule (`store.query()`, `store.events()`…).
 * - `withComputed` : les valeurs dérivées, recalculées seulement quand ce qu'elles lisent change.
 * - `withMethods` : la SEULE façon de modifier l'état, via `patchState` (mise à jour immuable, partielle).
 *
 * `providedIn: 'root'` : un seul store pour toute l'app — le filtre est conservé quand on quitte la page et qu'on revient.
 */
export const EventsStore = signalStore(
  { providedIn: 'root' },
  withState(initialEventsState),
  withComputed(({ events, query, city }) => ({
    /** Les villes présentes dans les données, triées, sans doublon (options du select). */
    cities: computed(() => [...new Set(events().map((event) => event.city))].sort((a, b) => a.localeCompare(b))),
    /** Les évènements qui correspondent au filtre (recherche insensible à la casse ET ville). */
    filteredEvents: computed(() => {
      const search = query().trim().toLocaleLowerCase();
      return events().filter(
        (event) =>
          (search === '' || event.title.toLocaleLowerCase().includes(search)) &&
          (city() === null || event.city === city()),
      );
    }),
  })),
  // Un 2e withComputed peut lire ce que le 1er a déclaré : les features se composent dans l'ordre.
  withComputed(({ filteredEvents, query, city }) => ({
    count: computed(() => filteredEvents().length),
    hasFilter: computed(() => query().trim() !== '' || city() !== null),
  })),
  withMethods((store, api = inject(EventsApi)) => ({
    setQuery(query: string): void {
      patchState(store, { query });
    },
    setCity(city: string | null): void {
      patchState(store, { city });
    },
    clearFilter(): void {
      patchState(store, { query: '', city: null });
    },
    /** Charge la liste. (Étape 12 : appelé depuis withHooks.onInit, et réécrit avec rxMethod.) */
    async load(): Promise<void> {
      patchState(store, { isLoading: true, error: null });
      try {
        const events = await firstValueFrom(api.list());
        patchState(store, { events, isLoading: false });
      } catch {
        patchState(store, { isLoading: false, error: 'Impossible de charger les évènements.' });
      }
    },
  })),
);
