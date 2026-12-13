import { patchState, signalStoreFeature, type, watchState, withHooks } from '@ngrx/signals';

/**
 * Feature réutilisable : persiste une PARTIE de l'état dans le localStorage et la relit à la création du store.
 *
 * `{ state: type<State>() }` : contrainte d'entrée. La feature ne s'ajoute qu'à un store qui a déjà ces propriétés
 * dans son état (sinon : erreur de compilation). C'est ce qui la rend sûre ET réutilisable.
 *
 * @param key  clé du localStorage
 * @param keys les propriétés à persister (pas tout l'état : ni les données serveur, ni le statut de chargement)
 */
export function withLocalStorage<State extends object>(key: string, keys: readonly (keyof State)[]) {
  return signalStoreFeature(
    { state: type<State>() },
    withHooks({
      onInit(store) {
        const saved = read<State>(key);
        if (saved) patchState(store, pick(saved, keys));
        // watchState : appelé tout de suite, puis à chaque changement de l'état (de façon synchrone).
        watchState(store, (state) => write(key, pick(state, keys)));
      },
    }),
  );
}

/** Ne garde que les propriétés demandées ET présentes (un vieux stockage incomplet ne casse rien). */
function pick<State extends object>(source: Partial<State>, keys: readonly (keyof State)[]): Partial<State> {
  const result: Partial<State> = {};
  for (const k of keys) {
    if (k in source) result[k] = source[k];
  }
  return result;
}

function read<State>(key: string): Partial<State> | null {
  try {
    const raw = localStorage.getItem(key);
    const value: unknown = raw === null ? null : JSON.parse(raw);
    return value !== null && typeof value === 'object' ? (value as Partial<State>) : null;
  } catch {
    return null; // JSON corrompu ou stockage indisponible (navigation privée) : on repart de l'état initial
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota dépassé ou stockage indisponible : la persistance est un bonus, pas une raison de planter.
  }
}
