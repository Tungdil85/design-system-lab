import { booleanAttribute, computed, Directive, input } from '@angular/core';

export type InputTextSize = 'small' | 'large';

/**
 * Champ texte, version Signal Forms.
 *
 * Aucun contrat à implémenter : l'<input> est NATIF, `[formField]` gère déjà sa valeur, son `disabled` et le
 * touched au blur. Et comme pour un composant `FormUiControl`, `[formField]` remplit TOUT SEUL les inputs de la
 * directive qui portent les noms du contrat : `invalid` et `touched`. Plus de NgControl, de ngOnInit, de RxJS.
 */
@Directive({
  selector: 'input[uiInputText]',
  host: {
    class: 'ui-inputtext',
    '[class.ui-inputtext-fluid]': 'fluid()',
    '[class.ui-inputtext-sm]': 'uiSize() === "small"',
    '[class.ui-inputtext-lg]': 'uiSize() === "large"',
    '[class.ui-invalid]': 'isInvalid()',
    // `|| null` : attribut ABSENT quand le champ est valide (pas aria-invalid="false").
    '[attr.aria-invalid]': 'isInvalid() || null',
  },
})
export class InputText {
  /** `uiSize` et pas `size` : `size` est déjà un attribut natif de <input> (largeur en caractères). */
  readonly uiSize = input<InputTextSize>();
  readonly fluid = input(false, { transform: booleanAttribute });
  /**
   * Rempli par `[formField]`. Sans formulaire, posé à la main. (Avec `[formField]`, le poser à la main est
   * refusé à la compilation : NG8022 — l'état vient du champ.)
   */
  readonly invalid = input(false, { transform: booleanAttribute });
  /**
   * Rempli par `[formField]`. Vrai par défaut : sans formulaire, `invalid` s'affiche tout de suite ; avec un
   * formulaire, seulement une fois le champ quitté — ou après `submit()`, qui marque tout comme touched.
   */
  readonly touched = input(true, { transform: booleanAttribute });

  protected readonly isInvalid = computed(() => this.invalid() && this.touched());
}
