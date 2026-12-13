import { computed, inject } from '@angular/core';
import { ToastService } from '@dsl/ui';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { setAllEntities, updateEntity, withEntities } from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, EMPTY, firstValueFrom, map, pipe, switchMap, tap } from 'rxjs';
import { EventsApi } from '../api/events-api';
import { EventSummary } from '../models/event';
import { withLocalStorage } from './features/with-local-storage';
import { setError, setFulfilled, setPending, withRequestStatus } from './features/with-request-status';

/** Délai entre la dernière frappe et la requête de recherche. */
export const SEARCH_DEBOUNCE = 300;

/** Clé du localStorage où le filtre est conservé. */
export const EVENTS_FILTER_STORAGE_KEY = 'dsl-events-filter';

/**
 * L'état « à nous » du store : le filtre. Le reste vient des features :
 * - `withEntities` range les évènements dans son propre état (`ids` + `entityMap`) ;
 * - `withRequestStatus` ajoute `requestStatus` (remplace les anciens `isLoading` / `error`).
 */
export interface EventsState {
  /** Texte de recherche (titre), envoyé au SERVEUR. '' = pas de recherche. */
  query: string;
  /** Ville choisie, filtrée CÔTÉ CLIENT. null = toutes les villes. */
  city: string | null;
}

export const initialEventsState: EventsState = { query: '', city: null };

/**
 * L'état de la page « Évènements ».
 *
 * - `withEntities<EventSummary>()` : une collection normalisée (`ids`, `entityMap`) + le computed `entities`.
 *   On la modifie avec des updaters (`setAllEntities`, `updateEntity`) passés à `patchState`.
 * - `withHooks.onInit` : le chargement démarre à la création du store, la page n'a rien à appeler.
 * - `withRequestStatus` / `withLocalStorage` : nos features réutilisables (dossier `features/`).
 * - `rxMethod` : la recherche est un FLUX (une valeur par frappe) → debounce + switchMap (annule la requête périmée).
 */
export const EventsStore = signalStore(
  { providedIn: 'root' },
  withEntities<EventSummary>(),
  withState<EventsState>(initialEventsState),
  // Seul le FILTRE est persisté : les évènements viennent du serveur, le statut n'a pas de sens au rechargement.
  // Piège de typage constaté : placée APRÈS withRequestStatus(), la contrainte `type<EventsState>()` de cette
  // feature ne passait plus (TS2769 sur tout signalStore). Juste après withState, elle compile.
  withLocalStorage<EventsState>(EVENTS_FILTER_STORAGE_KEY, ['query', 'city']),
  withRequestStatus(),
  // withProps : des dépendances rangées dans le store. Le `_` les rend PRIVÉES (invisibles hors du store).
  withProps(() => ({ _api: inject(EventsApi), _toast: inject(ToastService) })),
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
  withMethods((store) => ({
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
        tap(() => patchState(store, setPending())),
        // switchMap : une nouvelle recherche DÉSABONNE la précédente → HttpClient annule la requête en vol.
        switchMap((query) =>
          store._api.list(query).pipe(
            tap((events) => patchState(store, setAllEntities(events), setFulfilled())),
            // catchError DANS le switchMap : une erreur ne tue pas le flux, la recherche suivante repartira.
            catchError(() => {
              patchState(store, setError('Impossible de charger les évènements.'));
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
        await firstValueFrom(store._api.setFavorite(id, favorite));
      } catch {
        patchState(store, updateEntity({ id, changes: { favorite: !favorite } }));
        store._toast.add({
          severity: 'error',
          summary: 'Favori non enregistré',
          detail: `« ${event.title} » : le serveur a refusé, la modification est annulée.`,
        });
      }
    },
  })),
  withHooks({
    onInit(store) {
      // « Chargement… » tout de suite, sans attendre la fin du debounce de la 1re recherche.
      patchState(store, setPending());
      // On branche la recherche sur le SIGNAL query : 1er chargement maintenant, puis à chaque frappe.
      store.search(store.query);
    },
  }),
);
