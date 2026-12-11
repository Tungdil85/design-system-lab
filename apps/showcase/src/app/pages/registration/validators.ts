import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { catchError, map, Observable, of, switchMap, timer } from 'rxjs';

/** Validateur de GROUPE pour des cases à cocher : au plus `max` valeurs cochées. */
export const maxSelection =
  (max: number): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    return Array.isArray(value) && value.length > max ? { maxSelection: { max, actual: value.length } } : null;
  };

/**
 * Case à cocher obligatoire (CGU). On n'utilise pas `Validators.requiredTrue` : il pose la clé `required`,
 * on ne pourrait donc pas afficher un message différent de « Ce champ est requis ».
 */
export const mustBeChecked: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  control.value === true ? null : { requiredTrue: true };

/** Téléphone français : 10 chiffres commençant par 0, ou +33 suivi de 9 chiffres (espaces, points, tirets tolérés). */
export const PHONE_PATTERN = /^(?:0\d|\+33\s?\d)(?:[\s.-]?\d{2}){4}$/;

/** N° de carte étudiante : 8 à 12 lettres ou chiffres. */
export const STUDENT_CARD_PATTERN = /^[A-Z0-9]{8,12}$/i;

/** Code postal français : 5 chiffres. */
export const ZIP_PATTERN = /^\d{5}$/;

/** N° de TVA intracommunautaire : 2 lettres pays + 2 à 13 caractères (ex. FR12345678901). */
export const VAT_PATTERN = /^[A-Z]{2}[A-Z0-9]{2,13}$/;

/**
 * Validateur ASYNCHRONE « email déjà inscrit ».
 *
 * - `timer(300)` + `switchMap` : on attend une courte pause ; si la valeur change entre-temps, Angular se
 *   désabonne et la requête précédente est annulée (pas de réponse périmée qui arrive en dernier).
 * - Ne s'exécute que si les validateurs SYNCHRONES passent (Angular le garantit) : pas d'appel pour « abc ».
 * - Erreur réseau : on ne bloque pas l'inscription pour autant (null) ; le serveur tranchera à la soumission.
 */
export function emailNotTaken(isTaken: (email: string) => Observable<boolean>): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> =>
    timer(300).pipe(
      switchMap(() => isTaken(String(control.value ?? '').trim())),
      map((taken) => (taken ? { emailTaken: true } : null)),
      catchError(() => of(null)),
    );
}
