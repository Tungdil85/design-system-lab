import { computed, inject } from '@angular/core';
import { ToastService } from '@dsl/ui';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { setAllEntities, updateEntity, withEntities } from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, firstValueFrom, map, pipe, switchMap, tap } from 'rxjs';
import { EventsApi } from '../api/events-api';
import { EventSummary } from '../models/event';

/** Délai entre la dernière frappe et la requête de recherche. */
export const SEARCH_DEBOUNCE = 300;

/**
 * L'état « à nous » du store. Les évènements eux-mêmes ne sont plus ici : `withEntities` les range
 * dans son propre état (`ids` + `entityMap`).
 */
export interface EventsState {
  /** Texte de recherche (titre), envoyé au SERVEUR. '' = pas de recherche. */
  query: string;
  /** Ville choisie, filtrée CÔTÉ CLIENT. null = toutes les villes. */
  city: string | null;
  isLoading: boolean;
  error: string | null;
}

export const initialEventsState: EventsState = {
  query: '',
  city: null,
  // true dès le départ : le 1er chargement part tout seul dans onInit, la page n'a pas à afficher « 0 évènement ».
  isLoading: true,
  error: null,
};

/**
 * L'état de la page « Évènements ».
 *
 * - `withEntities<EventSummary>()` : une collection normalisée (`ids`, `entityMap`) + le computed `entities`.
 *   On la modifie avec des updaters (`setAllEntities`, `updateEntity`) passés à `patchState`.
 * - `withHooks.onInit` : le chargement démarre à la création du store, la page n'a rien à appeler.
 * - `rxMethod` : la recherche est un FLUX (une valeur par frappe) → debounce + switchMap (annule la requête périmée).
 */
export const EventsStore = signalStore(
  { providedIn: 'root' },
  withEntities<EventSummary>(),
  withState(initialEventsState),
  withComputed(({ entities, query, city }) => {
    // Constante locale : réutilisée par les computed du même bloc, sans entrer dans le store.
    const filteredEvents = computed(() => {
      const selected = city();
      return selected === null ? entities() : entities().filter((event) => event.city === selected);
    });
    return {
      filteredEvents,
      count: computed(() => filteredEvents().length),
      hasFilter: computed(() => query().trim() !== '' || city() !== null),
      /**
       * Les villes des évènements chargés, triées, sans doublon. La ville choisie y reste même si la recherche
       * serveur ne renvoie plus d'évènement dans cette ville (sinon le select perdrait son libellé).
       */
      cities: computed(() => {
        const set = new Set(entities().map((event) => event.city));
        const selected = city();
        if (selected !== null) set.add(selected);
        return [...set].sort((a, b) => a.localeCompare(b));
      }),
    };
  }),
  withMethods((store, api = inject(EventsApi), toast = inject(ToastService)) => ({
    setQuery(query: string): void {
      patchState(store, { query });
    },
    setCity(city: string | null): void {
      patchState(store, { city });
    },
    clearFilter(): void {
      patchState(store, { query: '', city: null });
    },

    /**
     * Recherche côté serveur. On peut l'appeler avec une valeur (`search('ng')`) ou avec un SIGNAL
     * (`search(store.query)`) : elle se relance alors à chaque changement du signal.
     */
    search: rxMethod<string>(
      pipe(
        map((query) => query.trim()),
        debounceTime(SEARCH_DEBOUNCE),
        distinctUntilChanged(),
        tap(() => patchState(store, { isLoading: true, error: null })),
        // switchMap : une nouvelle recherche DÉSABONNE la précédente → HttpClient annule la requête en vol.
        switchMap((query) =>
          api.list(query).pipe(
            tap((events) => patchState(store, setAllEntities(events), { isLoading: false })),
            // catchError DANS le switchMap : une erreur ne tue pas le flux, la recherche suivante repartira.
            catchError(() => {
              patchState(store, { isLoading: false, error: 'Impossible de charger les évènements.' });
              return EMPTY;
            }),
          ),
        ),
      ),
    ),

    /**
     * Mise à jour OPTIMISTE : l'étoile change tout de suite, la requête part ensuite.
     * Si le serveur refuse : rollback (on remet l'ancienne valeur) + toast d'erreur.
     */
    async toggleFavorite(id: string): Promise<void> {
      const event = store.entityMap()[id];
      if (!event) return;
      const favorite = !event.favorite;
      patchState(store, updateEntity({ id, changes: { favorite } }));
      try {
        await firstValueFrom(api.setFavorite(id, favorite));
      } catch {
        patchState(store, updateEntity({ id, changes: { favorite: !favorite } }));
        toast.add({
          severity: 'error',
          summary: 'Favori non enregistré',
          detail: `« ${event.title} » : le serveur a refusé, la modification est annulée.`,
        });
      }
    },
  })),
  withHooks({
    onInit(store) {
      // On branche la recherche sur le SIGNAL query : 1er chargement maintenant, puis à chaque frappe.
      store.search(store.query);
    },
  }),
);
