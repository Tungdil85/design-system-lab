import { Component, computed, inject, input } from '@angular/core';
import { ICONS, type IconName } from '../icons/icons';
import { DSL_CONFIG } from '../theme/dsl-config';
import { componentTokens } from '../theme/engine';
import { type ComponentTokens } from '../theme/types';

// Pas la même union que ButtonSeverity : un message INFORME (info → error), un bouton déclenche une ACTION.
export type MessageSeverity = 'info' | 'success' | 'warn' | 'error';
export type MessageVariant = 'outlined' | 'simple';
export type MessageSize = 'small' | 'large';

const SIZE_CLASS: Record<MessageSize, string> = { small: 'sm', large: 'lg' };

@Component({
  selector: 'ui-message',
  imports: [],
  templateUrl: './message.html',
  styleUrl: './message.scss',
  host: { '[style]': 'dtStyle()' },
})
export class Message {
  readonly severity = input<MessageSeverity>('info');
  readonly variant = input<MessageVariant | undefined>();
  readonly size = input<MessageSize | undefined>();
  /** Texte du message ; un contenu projeté l'emporte (comme `label` pour ui-button). */
  readonly text = input<string>('');
  readonly icon = input<IconName | undefined>();
  /** Surcharge des tokens `components.message` pour cette instance. */
  readonly dt = input<ComponentTokens>();

  private readonly prefix = inject(DSL_CONFIG, { optional: true })?.theme.options?.prefix ?? 'dsl';

  protected readonly dtStyle = computed(() => componentTokens('message', this.dt(), this.prefix));

  protected readonly classes = computed(() => {
    const variant = this.variant();
    const size = this.size();

    return [
      'ui-message',
      `ui-message-${this.severity()}`,
      variant && `ui-message-${variant}`,
      size && `ui-message-${SIZE_CLASS[size]}`,
    ]
      .filter(Boolean)
      .join(' ');
  });

  /**
   * `alert` (assertif) : le lecteur d'écran COUPE ce qu'il lisait pour l'annoncer → erreurs et avertissements.
   * `status` (poli) : annoncé à la prochaine pause → informations et confirmations.
   */
  protected readonly role = computed(() => {
    const severity = this.severity();
    return severity === 'error' || severity === 'warn' ? 'alert' : 'status';
  });

  protected readonly iconPath = computed(() => {
    const icon = this.icon();
    return icon ? ICONS[icon] : null;
  });
}
