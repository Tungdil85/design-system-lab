import { booleanAttribute, Component, computed, ElementRef, input, model, output, viewChild } from '@angular/core';
import type { FormCheckboxControl } from '@angular/forms/signals';
import { ICONS } from '@dsl/ui';

/**
 * Case à cocher, version Signal Forms (`FormCheckboxControl`).
 *
 * Plus de ControlValueAccessor : `[formField]` lit et écrit directement le `model` `checked`,
 * et remplit tout seul les inputs optionnels du contrat (`disabled`, `invalid`, `touched`, `required`)
 * et écoute l'output `touch`.
 *
 * Volontairement BINAIRE seulement : la valeur est un `boolean`. Plus de `trueValue` / `falseValue`
 * (une API qui veut 'Y' / 'N' se convertit en bordure, à l'envoi), plus de mode groupe
 * (un groupe = un tableau d'objets avec un `selected: boolean` par case dans le modèle).
 */
@Component({
  selector: 'ui-checkbox',
  templateUrl: './checkbox.html',
  styleUrl: './checkbox.scss',
  host: {
    class: 'ui-checkbox',
    '[class.ui-checkbox-checked]': 'checked()',
    '[class.ui-checkbox-disabled]': 'disabled()',
    '[class.ui-invalid]': 'showInvalid()',
  },
})
export class Checkbox implements FormCheckboxControl {
    /** LE contrat : la valeur, lue ET écrite par `[formField]` (ou `[(checked)]` sans formulaire). */
  readonly checked = model(false);

  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  /**
   * Fourni par `[formField]`. Vrai par défaut : sans formulaire, un `[invalid]` posé à la main s'affiche
   * tout de suite ; avec un formulaire, l'erreur n'apparaît qu'une fois la case quittée (ou le form soumis).
   */
  readonly touched = input(true, { transform: booleanAttribute });
  readonly inputId = input<string>();

  /** Émis au blur : `[formField]` passe alors le champ à touched. */
  readonly touch = output<void>();

  protected readonly checkIcon = ICONS.check;
  protected readonly showInvalid = computed(() => this.invalid() && this.touched());

  private readonly nativeInput = viewChild.required<ElementRef<HTMLInputElement>>('native');

  /** Appelé par `focusBoundControl()` (ex. focus sur la 1re erreur après submit) : l'hôte n'est pas focusable. */
  focus(options?: FocusOptions): void {
    this.nativeInput().nativeElement.focus(options);
  }

  protected toggle(): void {
    this.checked.update((checked) => !checked);
  }
}
