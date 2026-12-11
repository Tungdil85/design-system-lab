import { ActiveDescendantKeyManager } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, ConnectedPosition } from '@angular/cdk/overlay';
import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ICONS } from '../icons/icons';
import { SelectOption } from './select-option';

let nextId = 0;

/** Lit `option[key]` ; sans clé, l'option elle-même (options primitives, ou valeur = objet entier). */
function read(option: unknown, key: string | undefined): unknown {
  if (key === undefined || option === null || typeof option !== 'object') return option;
  return (option as Record<string, unknown>)[key];
}

/**
 * Liste déroulante, API calquée sur Optimus : `options`, `optionLabel`, `optionValue`, `placeholder`, `showClear`.
 *
 * Accessibilité (pattern APG « select-only combobox ») :
 * - déclencheur = `<button role="combobox">` : focus, disabled, `<label for>` natifs ;
 * - la liste (`role="listbox"`) s'ouvre dans un overlay CDK ; le focus RESTE sur le bouton, l'option active est
 *   désignée par `aria-activedescendant` (géré par l'`ActiveDescendantKeyManager` du CDK).
 */
@Component({
  selector: 'ui-select',
  imports: [CdkConnectedOverlay, SelectOption],
  templateUrl: './select.html',
  styleUrl: './select.scss',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: Select, multi: true }],
  host: {
    class: 'ui-select',
    '[class.ui-select-filled]': 'filled()',
    '[class.ui-select-open]': 'open()',
    '[class.ui-select-disabled]': 'isDisabled()',
    '[class.ui-select-clearable]': 'clearVisible()',
    '[class.ui-invalid]': 'invalid()',
    '[class.ui-select-fluid]': 'fluid()',
  },
})
export class Select implements ControlValueAccessor {
  readonly options = input<readonly unknown[]>([]);
  /** Clé du texte affiché (`"name"`). Absente : l'option est affichée telle quelle. */
  readonly optionLabel = input<string>();
  /** Clé de la valeur (`"code"`). Absente : la valeur est l'option entière. */
  readonly optionValue = input<string>();
  readonly placeholder = input<string>();
  readonly inputId = input<string>();
  /** Affiche un bouton × qui remet la valeur à null. */
  readonly showClear = input(false, { transform: booleanAttribute });
  readonly emptyMessage = input('Aucune option');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly fluid = input(false, { transform: booleanAttribute });

  protected readonly chevronIcon = ICONS['chevron-down'];
  protected readonly clearIcon = ICONS.times;

  private readonly injector = inject(Injector);
  /** Point d'accroche de l'overlay : tout l'hôte (la liste prend sa largeur). */
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly items = viewChildren(SelectOption);

  private readonly uid = `ui-select-${nextId++}`;
  protected readonly listboxId = `${this.uid}-listbox`;
  protected optionId(index: number) {
    return `${this.uid}-option-${index}`;
  }

  /** La valeur brute du contrôle. Le label affiché en est DÉRIVÉ : si les options arrivent après, il suit. */
  private readonly model = signal<unknown>(null);
  protected readonly selectedIndex = computed(() => {
    const model = this.model();
    return this.options().findIndex((option) => this.valueOf(option) === model);
  });
  protected readonly filled = computed(() => this.selectedIndex() !== -1);
  protected readonly selectedLabel = computed(() => {
    const index = this.selectedIndex();
    return index === -1 ? null : this.labelOf(this.options()[index]);
  });

  private readonly formDisabled = signal(false);
  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  protected readonly clearVisible = computed(() => this.showClear() && this.filled() && !this.isDisabled());

  protected readonly open = signal(false);
  /** Id de l'option active (pour aria-activedescendant) : le key manager n'est pas réactif, on le recopie ici. */
  protected readonly activeId = signal<string | null>(null);

  protected readonly positions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  ];

  /**
   * Navigation clavier du CDK : flèches, Home/End, saisie de lettres (typeahead sur getLabel()).
   * Il reçoit le SIGNAL des options : quand la liste est rendue (ouverture), il voit les nouvelles options.
   */
  private readonly keyManager = new ActiveDescendantKeyManager(this.items, this.injector)
    .withVerticalOrientation()
    .withHomeAndEnd()
    .withTypeAhead(200)
    .withWrap(false);

  private onChange: (value: unknown) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  constructor() {
    const sub = this.keyManager.change.subscribe((index) => this.activeId.set(this.optionId(index)));
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      this.keyManager.destroy();
    });
    // Désactivé pendant que la liste est ouverte (control.disable()) : on la ferme.
    effect(() => {
      if (this.isDisabled()) this.close();
    });
  }

  protected labelOf(option: unknown): string {
    return String(read(option, this.optionLabel()) ?? '');
  }

  private valueOf(option: unknown): unknown {
    return read(option, this.optionValue());
  }

  // --- Ouverture / fermeture -------------------------------------------------------

  protected toggle() {
    if (this.open()) this.close();
    else this.show();
  }

  private show() {
    if (this.isDisabled() || this.open()) return;
    this.open.set(true);
    // Les options n'existent qu'APRÈS le rendu de l'overlay : on attend ce rendu pour activer
    // l'option sélectionnée (ou la première), comme le demande le pattern APG.
    afterNextRender(
      () => {
        const index = this.selectedIndex();
        this.keyManager.setActiveItem(index === -1 ? 0 : index);
      },
      { injector: this.injector },
    );
  }

  protected close() {
    if (!this.open()) return;
    this.open.set(false);
    this.activeId.set(null);
  }

  /** Clic hors de la liste. Le clic sur le déclencheur est « dehors » aussi : on le laisse à toggle(). */
  protected onOutsideClick(event: MouseEvent) {
    if (this.host.nativeElement.contains(event.target as Node)) return;
    this.close();
  }

  // --- Sélection ----------------------------------------------------------------------

  protected selectIndex(index: number) {
    const option = this.options()[index];
    if (option === undefined) return;
    const value = this.valueOf(option);
    if (value !== this.model()) {
      this.model.set(value);
      this.onChange(value);
    }
    this.close();
    this.trigger().nativeElement.focus();
  }

  protected clear(event: Event) {
    event.stopPropagation();
    this.model.set(null);
    this.onChange(null);
    this.close();
    this.trigger().nativeElement.focus();
  }

  protected onOptionHover(index: number) {
    this.keyManager.setActiveItem(index);
  }

  // --- Clavier (sur le déclencheur, qui garde le focus) ------------------------------

  protected onKeydown(event: KeyboardEvent) {
    if (this.isDisabled()) return;

    if (!this.open()) {
      // Entrée / Espace / flèches ouvrent. preventDefault : sinon le <button> déclencherait AUSSI un clic,
      // et la page défilerait sur Espace / flèches.
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        this.show();
      }
      return;
    }

    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.keyManager.activeItemIndex !== null && this.keyManager.activeItemIndex >= 0) {
          this.selectIndex(this.keyManager.activeItemIndex);
        }
        return;
      case 'Escape':
        event.preventDefault();
        this.close();
        return;
      case 'Tab':
        this.close(); // le focus part : on ferme sans choisir
        return;
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End':
        event.preventDefault();
        this.keyManager.onKeydown(event);
        return;
      default:
        // Une lettre : le key manager cherche une option qui commence par cette lettre (typeahead).
        this.keyManager.onKeydown(event);
    }
  }

  // --- ControlValueAccessor -----------------------------------------------------------

  writeValue(value: unknown): void {
    this.model.set(value ?? null);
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
