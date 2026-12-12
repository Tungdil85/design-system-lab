import { Component, computed, inject, input, Signal } from '@angular/core';
import type { ValidationError } from '@angular/forms/signals';
import { FALLBACK_ERROR_MESSAGE, Message, UI_ERROR_MESSAGES } from '@dsl/ui';

/**
 * Ce que ui-field-error lit d'un champ. Un `FieldTree` de Signal Forms (`form.email`) est une fonction qui
 * renvoie l'état du champ : il correspond à ce type, quel que soit le type de sa valeur.
 */
export type FieldErrorSource = () => {
  readonly errors: Signal<readonly ValidationError[]>;
  readonly touched: Signal<boolean>;
};

/**
 * Affiche la PREMIÈRE erreur d'un champ, sous le champ, une fois que l'utilisateur a pu la provoquer.
 * Relier le champ au message avec `aria-describedby` :
 *
 *   <input uiInputText id="email" [formField]="form.email" aria-describedby="email-error" />
 *   <ui-field-error id="email-error" [field]="form.email" />
 *
 * Version Signal Forms : l'état du champ est DÉJÀ un signal → un simple `computed`, plus de RxJS, de
 * `control.events` ni de `FormGroupDirective` (submit() marque tout le formulaire comme touched).
 */
@Component({
  selector: 'ui-field-error',
  imports: [Message],
  templateUrl: './field-error.html',
  styleUrl: './field-error.scss',
})
export class FieldError {
  readonly field = input.required<FieldErrorSource>();

  private readonly messages = inject(UI_ERROR_MESSAGES);

  /**
   * Le message à afficher, ou `null`. Priorité : le `message` posé dans le schéma (`required(f.x, { message })`),
   * puis le dictionnaire `UI_ERROR_MESSAGES` indexé par le `kind` de l'erreur, puis un message générique.
   */
  protected readonly message = computed(() => {
    const state = this.field()();
    if (!state.touched()) return null;

    // Seulement la première : un champ vide n'a pas besoin d'entendre en plus « email invalide ».
    const [error] = state.errors();
    if (!error) return null;
    return error.message ?? this.messages[error.kind]?.(error) ?? FALLBACK_ERROR_MESSAGE;
  });
}
