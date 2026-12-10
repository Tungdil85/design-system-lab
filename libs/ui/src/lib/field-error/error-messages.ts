import { InjectionToken, Provider } from '@angular/core';

/**
 * Traduit UNE erreur de validation en texte. Reçoit la valeur de l'erreur telle que le validateur l'a posée :
 * `minlength` → `{ requiredLength: 8, actualLength: 3 }`, `required` → `true`…
 */
export type ErrorMessageFn = (error: unknown) => string;

/** Clé d'erreur (`required`, `email`, `emailTaken`…) → message. */
export type ErrorMessages = Record<string, ErrorMessageFn>;

/** Message affiché pour une erreur que le dictionnaire ne connaît pas. */
export const FALLBACK_ERROR_MESSAGE = 'Valeur invalide';

const lengthOf = (error: unknown) => (error as { requiredLength: number }).requiredLength;
const limitOf = (error: unknown, key: 'min' | 'max') => (error as Record<typeof key, number>)[key];

/** Les messages des validateurs fournis par Angular (`Validators.*`). */
export const DEFAULT_ERROR_MESSAGES: ErrorMessages = {
  required: () => 'Ce champ est requis',
  requiredTrue: () => 'Cette case doit être cochée',
  email: () => 'Adresse email invalide',
  minlength: (error) => `Au moins ${lengthOf(error)} caractères`,
  maxlength: (error) => `Au plus ${lengthOf(error)} caractères`,
  min: (error) => `Minimum : ${limitOf(error, 'min')}`,
  max: (error) => `Maximum : ${limitOf(error, 'max')}`,
  pattern: () => 'Format invalide',
};

/**
 * Le dictionnaire utilisé par `ui-field-error`. Grâce à la `factory`, il a une valeur par défaut :
 * pas besoin de le fournir pour que ça marche.
 */
export const UI_ERROR_MESSAGES = new InjectionToken<ErrorMessages>('UI_ERROR_MESSAGES', {
  providedIn: 'root',
  factory: () => DEFAULT_ERROR_MESSAGES,
});

/**
 * Ajoute ou remplace des messages, en gardant les autres par défaut :
 * `providers: [provideErrorMessages({ emailTaken: () => 'Email déjà inscrit' })]`.
 */
export const provideErrorMessages = (messages: ErrorMessages): Provider => ({
  provide: UI_ERROR_MESSAGES,
  useValue: { ...DEFAULT_ERROR_MESSAGES, ...messages },
});
