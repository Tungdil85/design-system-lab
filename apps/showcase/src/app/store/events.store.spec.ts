import { TestBed } from '@angular/core/testing';
import { ToastService } from '@dsl/ui';
import { Observable, of, Subject, throwError } from 'rxjs';
import { EventsApi } from '../api/events-api';
import { EventSummary } from '../models/event';
import { EventsStore, SEARCH_DEBOUNCE } from './events.store';

const EVENTS: EventSummary[] = [
  { id: 'a', title: 'Angular Lyon', date: '2027-01-01', city: 'Lyon' },
  { id: 'b', title: 'CSS Summit', date: '2027-02-01', city: 'Bordeaux' },
  { id: 'c', title: 'Angular Paris', date: '2027-03-01', city: 'Paris' },
  { id: 'd', title: 'RxJS Day', date: '2027-04-01', city: 'Lyon', favorite: true },
];

/** Un faux serveur : filtre sur le titre comme le vrai, et enregistre les appels. */
function fakeApi(
  overrides: {
    list?: (query: string) => Observable<EventSummary[]>;
    setFavorite?: (id: string, favorite: boolean) => Observable<void>;
  } = {},
) {
  return {
    list: vi.fn(
      overrides.list ??
        ((query: string) => of(EVENTS.filter((e) => e.title.toLowerCase().includes(query.toLowerCase())))),
    ),
    setFavorite: vi.fn(overrides.setFavorite ?? (() => of(undefined))),
  };
}

/**
 * Le store testé SANS composant. La recherche est debounced : on pilote le temps avec les faux timers
 * de Vitest, et TestBed.tick() exécute les effets (c'est un effet qui pousse le signal `query` dans le rxMethod).
 */
function setup(api = fakeApi()) {
  TestBed.configureTestingModule({ providers: [{ provide: EventsApi, useValue: api }] });
  const store = TestBed.inject(EventsStore);
  const toast = TestBed.inject(ToastService);
  const flush = () => {
    TestBed.tick();
    vi.advanceTimersByTime(SEARCH_DEBOUNCE);
  };
  flush();
  return { store, api, toast, flush };
}

describe('EventsStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  describe('chargement (withHooks.onInit + rxMethod)', () => {
    it('charge la liste tout seul à la création du store', () => {
      const { store, api } = setup();
      expect(api.list).toHaveBeenCalledOnce();
      expect(store.entities()).toEqual(EVENTS);
      expect(store.ids()).toEqual(['a', 'b', 'c', 'd']);
      expect(store.isLoading()).toBe(false);
    });

    it("en cas d'erreur, renseigne error ; la recherche suivante repart quand même", () => {
      let fail = true;
      const api = fakeApi({ list: () => (fail ? throwError(() => new Error('500')) : of(EVENTS)) });
      const { store, flush } = setup(api);
      expect(store.error()).toBe('Impossible de charger les évènements.');
      expect(store.isLoading()).toBe(false);

      fail = false;
      store.setQuery('a');
      flush();
      expect(store.error()).toBeNull();
      expect(store.count()).toBe(4);
    });
  });

  describe('recherche côté serveur', () => {
    it('taper vite ne lance qu’UNE requête, avec le dernier texte (debounce)', () => {
      const { store, api } = setup();
      api.list.mockClear();
      for (const query of ['a', 'an', 'ang', 'angular']) {
        store.setQuery(query);
        TestBed.tick();
        vi.advanceTimersByTime(100);
      }
      vi.advanceTimersByTime(SEARCH_DEBOUNCE);
      expect(api.list).toHaveBeenCalledOnce();
      expect(api.list).toHaveBeenCalledWith('angular');
      expect(store.entities().map((e) => e.id)).toEqual(['a', 'c']);
    });

    it('une réponse périmée est ignorée (switchMap annule la requête précédente)', () => {
      const slow = new Subject<EventSummary[]>();
      const api = fakeApi({ list: (query: string) => (query === 'css' ? slow : of([EVENTS[0]])) });
      const { store, flush } = setup(api);

      store.setQuery('css');
      flush(); // requête « css » partie, pas encore répondu
      store.setQuery('angular');
      flush(); // requête « angular » : répond tout de suite
      slow.next([EVENTS[1]]); // la vieille réponse arrive APRÈS : ignorée
      expect(store.entities()).toEqual([EVENTS[0]]);
      expect(slow.observed).toBe(false);
    });
  });

  describe('filtre par ville (côté client)', () => {
    it('cities : villes triées, sans doublon', () => {
      const { store } = setup();
      expect(store.cities()).toEqual(['Bordeaux', 'Lyon', 'Paris']);
    });

    it('setCity filtre ; null = toutes ; ne relance pas de requête', () => {
      const { store, api, flush } = setup();
      api.list.mockClear();
      store.setCity('Lyon');
      flush();
      expect(store.filteredEvents().map((e) => e.id)).toEqual(['a', 'd']);
      expect(store.hasFilter()).toBe(true);
      store.setCity(null);
      expect(store.count()).toBe(4);
      expect(api.list).not.toHaveBeenCalled();
    });

    it('la ville choisie reste dans les options même si la recherche ne la renvoie plus', () => {
      const { store, flush } = setup();
      store.setCity('Bordeaux');
      store.setQuery('angular');
      flush();
      expect(store.cities()).toEqual(['Bordeaux', 'Lyon', 'Paris']);
      expect(store.count()).toBe(0);
    });

    it('clearFilter remet recherche et ville à zéro', () => {
      const { store, flush } = setup();
      store.setQuery('rxjs');
      store.setCity('Lyon');
      flush();
      store.clearFilter();
      flush();
      expect(store.hasFilter()).toBe(false);
      expect(store.count()).toBe(4);
    });
  });

  describe('favoris (mise à jour optimiste)', () => {
    it("met à jour l'entité TOUT DE SUITE, avant la réponse du serveur", () => {
      const pending = new Subject<void>();
      const { store, api } = setup(fakeApi({ setFavorite: () => pending }));
      void store.toggleFavorite('a');
      expect(store.entityMap()['a'].favorite).toBe(true);
      expect(api.list).toHaveBeenCalledOnce();
    });

    it('envoie la nouvelle valeur au serveur (ajout puis retrait)', async () => {
      const { store, api } = setup();
      await store.toggleFavorite('a');
      expect(api.setFavorite).toHaveBeenLastCalledWith('a', true);
      await store.toggleFavorite('d');
      expect(api.setFavorite).toHaveBeenLastCalledWith('d', false);
      expect(store.entityMap()['d'].favorite).toBe(false);
    });

    it('si le serveur refuse : rollback + toast d’erreur', async () => {
      const { store, toast } = setup(fakeApi({ setFavorite: () => throwError(() => new Error('500')) }));
      await store.toggleFavorite('b');
      expect(store.entityMap()['b'].favorite).toBe(false);
      expect(toast.toasts()).toEqual([
        expect.objectContaining({ severity: 'error', summary: 'Favori non enregistré' }),
      ]);
    });
  });
});
