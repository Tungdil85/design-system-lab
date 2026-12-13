import { TestBed } from '@angular/core/testing';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { withLocalStorage } from './with-local-storage';

interface TestState {
  kept: string;
  other: number;
}

const KEY = 'test-store';

/** Un store de test minimal : seule `kept` est persistée. */
const TestStore = signalStore(
  withState<TestState>({ kept: 'initial', other: 0 }),
  withLocalStorage<TestState>(KEY, ['kept']),
  withMethods((store) => ({
    set: (changes: Partial<TestState>) => patchState(store, changes),
  })),
);

describe('withLocalStorage', () => {
  const create = () => TestBed.configureTestingModule({ providers: [TestStore] }).inject(TestStore);
  const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

  beforeEach(() => localStorage.clear());

  it("écrit les propriétés choisies dès la création, puis à chaque changement — et seulement elles", () => {
    const store = create();
    expect(saved()).toEqual({ kept: 'initial' });
    store.set({ kept: 'modifié', other: 5 });
    expect(saved()).toEqual({ kept: 'modifié' });
  });

  it('relit le stockage à la création du store', () => {
    localStorage.setItem(KEY, JSON.stringify({ kept: 'restauré' }));
    const store = create();
    expect(store.kept()).toBe('restauré');
    expect(store.other()).toBe(0);
  });

  it("ignore les propriétés stockées qui ne sont pas à persister", () => {
    localStorage.setItem(KEY, JSON.stringify({ kept: 'ok', other: 99 }));
    const store = create();
    expect(store.other()).toBe(0);
  });

  it("un stockage corrompu ne casse rien : on garde l'état initial", () => {
    localStorage.setItem(KEY, '{pas du json');
    const store = create();
    expect(store.kept()).toBe('initial');
  });
});
