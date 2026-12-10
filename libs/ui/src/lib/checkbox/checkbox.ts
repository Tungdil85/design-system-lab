import { booleanAttribute, Component, computed, inject, Injector, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { ICONS } from '../icons/icons';

@Component({
  selector: 'ui-checkbox',
  imports: [],
  templateUrl: './checkbox.html',
  styleUrl: './checkbox.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: Checkbox,
      multi: true
    }
  ],
  host: {
    class: 'ui-checkbox',
    '[class.ui-checkbox-checked]': 'checked()',
    '[class.ui-checkbox-disabled]': 'computedDisabled()',
    '[class.ui-invalid]': 'invalid()',
  }
})
export class Checkbox implements ControlValueAccessor {
  /** Mode groupe (sans `binary`) : valeur ajoutée au / retirée du tableau du contrôle. */
  readonly value = input<unknown>();
  readonly binary = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly inputId = input<string>();
  /** Valeur émise quand la case est cochée ; la case est cochée si et seulement si valeur === trueValue. */
  readonly trueValue = input<unknown>(true);
  /** Valeur émise quand la case est décochée. */
  readonly falseValue = input<unknown>(false);

  protected readonly checkIcon = ICONS.check;

  private readonly injector = inject(Injector);

  /**
   * La valeur du modèle telle quelle : 'Y', 1, true… en binary, un tableau en groupe.
   * `checked` en est DÉRIVÉ : si trueValue ou value change, la case suit.
   */
  private readonly model = signal<unknown>(null);
  protected readonly checked = computed(() => {
    const model = this.model(); // lu UNE fois : TypeScript peut l'affiner en tableau
    if (this.binary()) return model === this.trueValue();
    return Array.isArray(model) && model.includes(this.value());
  });
  protected disabledSignal = signal(false);
  protected computedDisabled = computed(() => this.disabled() || this.disabledSignal());

  protected onChange: (value: unknown) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  protected toggle(event: Event) {
    this.model.set(this.binary() ? this.nextBinaryValue() : this.nextGroupValue());
    this.onChange(this.model());
    // Le navigateur a DÉJÀ inversé la case native. Si onChange a changé la valeur dans la foulée (ex. un
    // valueChanges qui refuse le choix), checked() peut revenir à son ancienne valeur avant le rendu :
    // le binding [checked] ne voit alors « aucun changement » et ne corrige pas le DOM. On resynchronise.
    (event.target as HTMLInputElement).checked = this.checked();
  }

  private nextBinaryValue(): unknown {
    return this.checked() ? this.falseValue() : this.trueValue();
  }

  /** Toujours un NOUVEAU tableau (jamais de push) : value retirée si cochée, ajoutée à la fin sinon. */
  private nextGroupValue(): unknown[] {
    const current = this.currentGroupValue();
    return this.checked() ? current.filter((v) => v !== this.value()) : [...current, this.value()];
  }

  /**
   * Le tableau À JOUR du groupe. Piège : quand une autre case du groupe émet, Angular met le contrôle à jour
   * SANS rappeler notre writeValue (emitModelToViewChange: false) → notre `model` peut être périmé.
   * La vérité est dans le contrôle. On le récupère au moment du clic (injector.get) et pas via inject() dans
   * le constructeur : là, NgControl dépendrait de nous (NG_VALUE_ACCESSOR) et nous de lui → cycle.
   */
  private currentGroupValue(): unknown[] {
    const fromControl = this.injector.get(NgControl, null, { self: true, optional: true })?.value;
    const current = fromControl !== undefined ? fromControl : this.model();
    return Array.isArray(current) ? current : [];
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
    this.disabledSignal.set(isDisabled);
  }
}
