import { Component, computed, inject, input } from '@angular/core';
import { ICONS } from '../icons/icons';
import { ToastService } from './toast.service';

export type ToastPosition = 'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left' | 'bottom-center';

/**
 * Affiche la pile du `ToastService`. À poser UNE fois, en haut de l'app (`app.html`).
 *
 * Accessibilité : le conteneur est une région `aria-live="polite"` présente DÈS le départ (même vide) :
 * une région live ajoutée en même temps que son contenu n'est souvent pas annoncée. Quand une
 * notification y entre, le lecteur d'écran la lit sans voler le focus.
 */
@Component({
  selector: 'ui-toast',
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
  host: {
    class: 'ui-toast',
    '[class]': 'positionClass()',
  },
})
export class Toast {
  readonly position = input<ToastPosition>('top-right');
  /** Nom de la région pour les lecteurs d'écran. */
  readonly ariaLabel = input('Notifications');

  protected readonly service = inject(ToastService);
  protected readonly closeIcon = ICONS.times;
  protected readonly positionClass = computed(() => `ui-toast-${this.position()}`);
}
