import { booleanAttribute, Component, computed, ElementRef, input, model, output, viewChild } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

/**
 * Bouton radio, version Signal Forms (`FormValueControl`).
 *
 * Plusieurs `ui-radiobutton` sont liés au MÊME champ : `<ui-radiobutton [formField]="form.ticket" option="vip" />`.
 * Le contrat réserve le nom `value` à la valeur du CHAMP (le `model()` lu et écrit par `[formField]`) : la valeur
 * que CE bouton représente s'appelle donc `option` (c'était `value` dans la version ControlValueAccessor).
 *
 * Plus de `RadioRegistry` : tous les boutons lisent le même signal, donc quand l'un est choisi, les autres
 * se décochent tout seuls (le piège « writeValue n'est pas rappelé sur les autres boutons » a disparu).
 */
@Component({
  selector: 'ui-radiobutton',
  templateUrl: './radiobutton.html',
  styleUrl: './radiobutton.scss',
  host: {
    class: 'ui-radiobutton',
    '[class.ui-radiobutton-checked]': 'isChecked()',
    '[class.ui-radiobutton-disabled]': 'disabled()',
    '[class.ui-invalid]': 'showInvalid()',
  },
})
export class RadioButton<T = unknown> implements FormValueControl<T | null> {
  /** LE contrat : la valeur du groupe (du champ), lue ET écrite par `[formField]` (ou `[(value)]`). */
  readonly value = model<T | null>(null);
  /** La valeur que CE bouton représente (et écrit dans le champ quand on le choisit). */
  readonly option = input.required<T>();

  /** Le `name` natif (flèches du clavier, un seul coché) : fourni par `[formField]`, le même pour tout le groupe. */
  readonly name = input('');
  readonly inputId = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  /** Fourni par `[formField]` ; vrai par défaut (un `[invalid]` posé à la main s'affiche tout de suite). */
  readonly touched = input(true, { transform: booleanAttribute });

  /** Émis au blur : `[formField]` passe alors le champ à touched. */
  readonly touch = output<void>();

  /** Pas `checked` : le contrat FormValueControl INTERDIT ce nom (réservé à FormCheckboxControl). */
  protected readonly isChecked = computed(() => this.value() === this.option());
  protected readonly showInvalid = computed(() => this.invalid() && this.touched());

  private readonly nativeInput = viewChild.required<ElementRef<HTMLInputElement>>('native');

  focus(options?: FocusOptions): void {
    this.nativeInput().nativeElement.focus(options);
  }

  protected select(): void {
    this.value.set(this.option());
  }
}
