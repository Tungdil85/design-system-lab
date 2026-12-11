/** Les éléments focusables d'un contrôle en erreur, dans l'ordre du document. */
const INVALID_FOCUSABLE = [
  'input.ng-invalid:not([disabled])',
  'ui-select.ng-invalid button[role="combobox"]',
  'ui-checkbox.ng-invalid input:not([disabled])',
  'ui-radiobutton.ng-invalid input:not([disabled])',
].join(', ');

/**
 * Après un « Suivant » refusé : focus sur le premier champ en erreur. Sans ça, l'utilisateur au clavier ou
 * au lecteur d'écran ne sait pas que rien ne s'est passé, ni où regarder.
 *
 * `.ng-invalid` est posé par Angular sur chaque élément qui porte un contrôle (input natif, hôte d'un
 * ui-checkbox…) ; pour un composant, on vise l'élément focusable qu'il contient.
 */
export function focusFirstInvalid(container: HTMLElement): void {
  container.querySelector<HTMLElement>(INVALID_FOCUSABLE)?.focus();
}
