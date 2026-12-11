import { booleanAttribute, Component, computed, DestroyRef, inject, Injector, input, signal } from '@angular/core';
import { AbstractControl, ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { RadioRegistry, RegisteredRadio } from './radio-registry';

/**
 * Bouton radio : plusieurs `ui-radiobutton` partagent un contrôle, chacun avec sa `value`.
 * Coché si et seulement si `valeur du contrôle === value()` ; un clic émet `value()`.
 * Même architecture que `ui-checkbox` : un vrai `<input type="radio">` invisible au-dessus d'un rond dessiné.
 */
@Component({
  selector: 'ui-radiobutton',
  templateUrl: './radiobutton.html',
  styleUrl: './radiobutton.scss',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: RadioButton, multi: true }],
  host: {
    class: 'ui-radiobutton',
    '[class.ui-radiobutton-checked]': 'checked()',
    '[class.ui-radiobutton-disabled]': 'isDisabled()',
    '[class.ui-invalid]': 'invalid()',
  },
})
export class RadioButton implements ControlValueAccessor {
  /** La valeur que CE bouton représente (et émet quand on le choisit). */
  readonly value = input<unknown>();
  /** Le `name` natif : regroupe les boutons pour le navigateur (flèches du clavier, un seul coché). */
  readonly name = input<string>();
  readonly inputId = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });

  private readonly injector = inject(Injector);
  private readonly registry = inject(RadioRegistry);

  /** La valeur du GROUPE (celle du contrôle). */
  private readonly model = signal<unknown>(null);
  protected readonly checked = computed(() => this.model() === this.value());

  private readonly formDisabled = signal(false);
  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled());

  private onChange: (value: unknown) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  /** Notre fiche dans le registre (des fonctions fléchées : `this` reste ce composant). */
  private readonly registration: RegisteredRadio = {
    formControl: () => this.formControl(),
    syncGroupValue: (value) => this.model.set(value),
  };

  constructor() {
    this.registry.add(this.registration);
    inject(DestroyRef).onDestroy(() => this.registry.remove(this.registration));
  }

  protected select(event: Event) {
    const value = this.value();
    this.model.set(value);
    this.onChange(value);
    this.registry.select(this.registration, value);
    // Même garde-fou que la checkbox : si onChange a remis une autre valeur dans la foulée,
    // le binding [checked] ne verrait « aucun changement » → on resynchronise l'input natif.
    (event.target as HTMLInputElement).checked = this.checked();
  }

  /**
   * Lu à la demande (pas `inject(NgControl)` dans le constructeur) : NgControl dépend de nous via
   * NG_VALUE_ACCESSOR, nous injecter dans l'autre sens créerait un cycle.
   */
  private formControl(): AbstractControl | null {
    return this.injector.get(NgControl, null, { self: true, optional: true })?.control ?? null;
  }

  writeValue(value: unknown): void {
    this.model.set(value);
  }
  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }
}
