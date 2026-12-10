import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroupDirective, NgForm } from '@angular/forms';
import { EMPTY, Observable, map, merge, startWith, switchMap } from 'rxjs';
import { Message } from '../message/message';
import { FALLBACK_ERROR_MESSAGE, UI_ERROR_MESSAGES } from './error-messages';

/** Ce qu'on lit du contrôle à chaque évènement : un FormControl n'est pas un signal, on en prend une photo. */
interface ControlSnapshot {
  errors: Record<string, unknown> | null;
  touched: boolean;
  submitted: boolean;
}

/**
 * Affiche la PREMIÈRE erreur d'un contrôle, sous le champ, une fois que l'utilisateur a pu la provoquer
 * (champ touché, ou formulaire soumis). Relier le champ au message avec `aria-describedby` :
 *
 *   <input uiInputText id="email" formControlName="email" aria-describedby="email-error" />
 *   <ui-field-error id="email-error" [control]="form.controls.email" />
 */
@Component({
  selector: 'ui-field-error',
  imports: [Message],
  templateUrl: './field-error.html',
  styleUrl: './field-error.scss',
})
export class FieldError {
  readonly control = input.required<AbstractControl>();

  private readonly messages = inject(UI_ERROR_MESSAGES);

  /** Le <form [formGroup]> ou <form ngForm> parent, s'il y en a un : pour savoir s'il a été soumis. */
  private readonly form = inject(FormGroupDirective, { optional: true }) ?? inject(NgForm, { optional: true });
  private readonly submits: Observable<unknown> = this.form?.ngSubmit ?? EMPTY;

  /**
   * Une nouvelle photo à chaque évènement du contrôle (valeur, statut, touched…) ou soumission du formulaire.
   * `switchMap` : si l'input `control` change, on se désabonne de l'ancien et on suit le nouveau.
   */
  private readonly snapshot = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        merge(control.events, this.submits).pipe(
          startWith(null),
          map((): ControlSnapshot => ({
            errors: control.errors,
            touched: control.touched,
            submitted: this.form?.submitted ?? false,
          })),
        ),
      ),
    ),
    { initialValue: null },
  );

  /** Le message à afficher, ou `null` : rien tant que l'utilisateur n'a pas eu l'occasion de se tromper. */
  protected readonly message = computed(() => {
    const snapshot = this.snapshot();
    if (!snapshot?.errors || !(snapshot.touched || snapshot.submitted)) return null;

    // Seulement la première : un champ vide n'a pas besoin d'entendre en plus « email invalide ».
    const [key, error] = Object.entries(snapshot.errors)[0];
    return this.messages[key]?.(error) ?? FALLBACK_ERROR_MESSAGE;
  });
}
