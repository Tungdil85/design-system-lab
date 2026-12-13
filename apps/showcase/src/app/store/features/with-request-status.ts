import { computed } from '@angular/core';
import { signalStoreFeature, withComputed, withState } from '@ngrx/signals';

/** Où en est la requête en cours. Un seul champ au lieu de `isLoading` + `error` : pas d'état incohérent possible. */
export type RequestStatus = 'idle' | 'pending' | 'fulfilled' | { error: string };

export interface RequestStatusState {
  requestStatus: RequestStatus;
}

/**
 * Feature réutilisable : ajoute `requestStatus` à l'état, et `isPending` / `isFulfilled` / `error` en computed.
 * N'importe quel store peut l'ajouter (`withRequestStatus()`), puis la piloter avec les helpers ci-dessous.
 */
export function withRequestStatus() {
  return signalStoreFeature(
    withState<RequestStatusState>({ requestStatus: 'idle' }),
    withComputed(({ requestStatus }) => ({
      isPending: computed(() => requestStatus() === 'pending'),
      isFulfilled: computed(() => requestStatus() === 'fulfilled'),
      error: computed(() => {
        const status = requestStatus();
        return typeof status === 'object' ? status.error : null;
      }),
    })),
  );
}

/**
 * Helpers : des morceaux d'état à passer à `patchState`, combinables avec d'autres mises à jour :
 * `patchState(store, setAllEntities(events), setFulfilled())`.
 */
export function setPending(): RequestStatusState {
  return { requestStatus: 'pending' };
}

export function setFulfilled(): RequestStatusState {
  return { requestStatus: 'fulfilled' };
}

export function setError(error: string): RequestStatusState {
  return { requestStatus: { error } };
}
