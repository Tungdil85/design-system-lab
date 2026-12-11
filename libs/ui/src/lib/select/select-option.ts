import { Directive, ElementRef, inject, input, signal } from '@angular/core';
import { Highlightable } from '@angular/cdk/a11y';

/**
 * Une option de la liste de `ui-select`. Implémente `Highlightable` : c'est le contrat que
 * l'`ActiveDescendantKeyManager` du CDK utilise pour « activer » une option au clavier.
 *
 * Pattern « active descendant » : le FOCUS reste sur le bouton déclencheur ; l'option active est seulement
 * désignée par `aria-activedescendant` (son id) et mise en valeur visuellement (classe ui-select-option-focused).
 */
@Directive({
  selector: '[uiSelectOption]',
  host: {
    '[class.ui-select-option-focused]': 'active()',
  },
})
export class SelectOption implements Highlightable {
  /** Le texte de l'option : sert aussi à la recherche par lettres (typeahead) du key manager. */
  readonly label = input.required<string>({ alias: 'uiSelectOption' });

  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly active = signal(false);

  /** Lu par le key manager pour sauter les options désactivées (aucune ici). */
  readonly disabled = false;

  setActiveStyles(): void {
    this.active.set(true);
    // Garde l'option active visible quand la liste défile (scrollIntoView n'existe pas dans jsdom).
    this.element.scrollIntoView?.({ block: 'nearest' });
  }

  setInactiveStyles(): void {
    this.active.set(false);
  }

  getLabel(): string {
    return this.label();
  }
}
