import { booleanAttribute, Component, contentChild, input, TemplateRef } from '@angular/core';

/**
 * Une étape de `ui-stepper`. Ne rend RIEN elle-même : c'est une « fiche » que le stepper lit
 * (via `contentChildren`) pour dessiner l'en-tête, et dont il affiche le contenu quand elle est active.
 *
 * Le contenu est un `<ng-template>` : il n'est créé que quand l'étape est affichée (rendu paresseux),
 * et il reçoit les actions du stepper (`next`, `prev`, `activate`) dans son contexte.
 *
 * ```html
 * <ui-step value="billet" label="Billet" [completed]="billetValide">
 *   <ng-template let-next="next" let-prev="prev">…</ng-template>
 * </ui-step>
 * ```
 */
// Un composant au template VIDE (et pas une directive) : la convention du lint veut des sélecteurs d'élément
// pour les composants seulement. Il ne rend rien : son contenu passe par le ng-template.
@Component({ selector: 'ui-step', template: '' })
export class Step {
  /** Identifiant de l'étape, comparé (===) à la valeur du stepper. */
  readonly value = input.required<unknown>();
  readonly label = input.required<string>();
  /** Étape validée : pastille « coche » ; en mode `linear`, débloque les étapes suivantes. */
  readonly completed = input(false, { transform: booleanAttribute });
  /** Étape en erreur : pastille rouge « ! », annoncée aux lecteurs d'écran. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Jamais accessible par l'en-tête. */
  readonly disabled = input(false, { transform: booleanAttribute });

  /** Le contenu de l'étape : le `<ng-template>` placé à l'intérieur. */
  readonly content = contentChild(TemplateRef);
}
