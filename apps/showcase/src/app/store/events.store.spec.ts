import { TestBed } from '@angular/core/testing';
import { getState } from '@ngrx/signals';
import { Observable, of, throwError } from 'rxjs';
import { EventsApi } from '../api/events-api';
import { EventSummary } from '../models/event';
import { EventsStore, initialEventsState } from './events.store';

const EVENTS: EventSummary[] = [
  { id: 'a', title: 'Angular Lyon', date: '2027-01-01', city: 'Lyon' },
  { id: 'b', title: 'CSS Summit', date: '2027-02-01', city: 'Bordeaux' },
  { id: 'c', title: 'Angular Paris', date: '2027-03-01', city: 'Paris' },
  { id: 'd', title: 'RxJS Day', date: '2027-04-01', city: 'Lyon' },
];

/** Le store testé SANS composant : on l'injecte, l'API est remplacée par un faux. */
function setup(list: () => Observable<EventSummary[]> = () => of(EVENTS)) {
  TestBed.configureTestingModule({ providers: [{ provide: EventsApi, useValue: { list } }] });
  return TestBed.inject(EventsStore);
}

describe('EventsStore', () => {
  it("démarre avec l'état initial", () => {
    const store = setup();
    expect(getState(store)).toEqual(initialEventsState);
    expect(store.filteredEvents()).toEqual([]);
    expect(store.count()).toBe(0);
  });

  describe('load()', () => {
    it('remplit events et repasse isLoading à false', async () => {
      const store = setup();
      const loading = store.load();
      expect(store.isLoading()).toBe(true);
      await loading;
      expect(store.events()).toEqual(EVENTS);
      expect(store.isLoading()).toBe(false);
      expect(store.error()).toBeNull();
    });

    it("en cas d'erreur, renseigne error et garde la liste vide", async () => {
      const store = setup(() => throwError(() => new Error('500')));
      await store.load();
      expect(store.error()).toBe('Impossible de charger les évènements.');
      expect(store.isLoading()).toBe(false);
      expect(store.events()).toEqual([]);
    });
  });

  describe('filtre', () => {
    it('cities : villes triées, sans doublon', async () => {
      const store = setup();
      await store.load();
      expect(store.cities()).toEqual(['Bordeaux', 'Lyon', 'Paris']);
    });

    it('setQuery filtre sur le titre, sans tenir compte de la casse ni des espaces autour', async () => {
      const store = setup();
      await store.load();
      store.setQuery('  angular ');
      expect(store.filteredEvents().map((e) => e.id)).toEqual(['a', 'c']);
      expect(store.count()).toBe(2);
      expect(store.hasFilter()).toBe(true);
    });

    it('setCity filtre sur la ville ; null = toutes', async () => {
      const store = setup();
      await store.load();
      store.setCity('Lyon');
      expect(store.filteredEvents().map((e) => e.id)).toEqual(['a', 'd']);
      store.setCity(null);
      expect(store.count()).toBe(4);
    });

    it('recherche ET ville se combinent', async () => {
      const store = setup();
      await store.load();
      store.setQuery('angular');
      store.setCity('Lyon');
      expect(store.filteredEvents().map((e) => e.id)).toEqual(['a']);
    });

    it("clearFilter remet le filtre à zéro sans toucher aux évènements", async () => {
      const store = setup();
      await store.load();
      store.setQuery('rxjs');
      store.setCity('Lyon');
      store.clearFilter();
      expect(store.hasFilter()).toBe(false);
      expect(store.count()).toBe(4);
    });

    it("patchState est immuable : un nouvel état, l'ancien tableau n'est pas modifié", async () => {
      const store = setup();
      await store.load();
      const before = getState(store);
      store.setQuery('css');
      expect(getState(store)).not.toBe(before);
      expect(before.query).toBe('');
      expect(getState(store).events).toBe(before.events);
    });
  });
});
