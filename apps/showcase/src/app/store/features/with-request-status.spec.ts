import { TestBed } from '@angular/core/testing';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { setError, setFulfilled, setPending, withRequestStatus } from './with-request-status';

/** Un store de test minimal : la feature est testée seule, sans EventsStore. */
const TestStore = signalStore(
  withState({ data: 0 }),
  withRequestStatus(),
  withMethods((store) => ({
    pending: () => patchState(store, setPending()),
    done: (data: number) => patchState(store, { data }, setFulfilled()),
    fail: (message: string) => patchState(store, setError(message)),
  })),
);

describe('withRequestStatus', () => {
  const create = () => TestBed.configureTestingModule({ providers: [TestStore] }).inject(TestStore);

  it('démarre à idle', () => {
    const store = create();
    expect(store.requestStatus()).toBe('idle');
    expect(store.isPending()).toBe(false);
    expect(store.isFulfilled()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('setPending → isPending', () => {
    const store = create();
    store.pending();
    expect(store.isPending()).toBe(true);
  });

  it('setFulfilled se combine avec une autre mise à jour dans le même patchState', () => {
    const store = create();
    store.pending();
    store.done(42);
    expect(store.data()).toBe(42);
    expect(store.isFulfilled()).toBe(true);
    expect(store.isPending()).toBe(false);
  });

  it("setError → error contient le message, et on n'est plus en attente", () => {
    const store = create();
    store.pending();
    store.fail('Oups');
    expect(store.error()).toBe('Oups');
    expect(store.isPending()).toBe(false);
  });
});
