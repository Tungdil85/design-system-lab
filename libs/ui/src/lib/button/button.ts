import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { ICONS, type IconName } from '../icons/icons';
import { DSL_CONFIG } from '../theme/dsl-config';
import { componentTokens } from '../theme/engine';
import { type ComponentTokens } from '../theme/types';

export type ButtonSeverity = 'primary' | 'secondary' | 'success' | 'danger';
export type ButtonVariant = 'outlined' | 'text';
export type ButtonSize = 'small' | 'large';
export type ButtonIconPos = 'left' | 'right';
export type ButtonType = 'button' | 'submit' | 'reset';

const SIZE_CLASS: Record<ButtonSize, string> = { small: 'sm', large: 'lg' };

@Component({
  selector: 'ui-button',
  imports: [],
  templateUrl: './button.html',
  styleUrl: './button.scss',
  // Les variables de `dt` sont posées sur <ui-button> : héritées, elles ne changent que CE bouton.
  host: { '[style]': 'dtStyle()' },
})
export class Button {
  readonly label = input<string>('');
  readonly severity = input<ButtonSeverity>('primary');
  readonly variant = input<ButtonVariant | undefined>(undefined);
  readonly size = input<ButtonSize | undefined>();
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly icon = input<IconName | undefined>();
  readonly iconPos = input<ButtonIconPos>('left');
  /** Surcharge des tokens `components.button` pour cette instance : `[dt]="{ borderRadius: '9999px' }"`. */
  readonly dt = input<ComponentTokens>();
  readonly type = input<ButtonType>('button');
  readonly ariaLabel = input<string | undefined>();

  private readonly prefix = inject(DSL_CONFIG, { optional: true })?.theme.options?.prefix ?? 'dsl';

  protected readonly dtStyle = computed(() => componentTokens('button', this.dt(), this.prefix));

  protected readonly classes = computed(() => {
    const variant = this.variant();
    const size = this.size();

    return [
      'ui-button',
      `ui-button-${this.severity()}`,
      variant && `ui-button-${variant}`,
      size && `ui-button-${SIZE_CLASS[size]}`,
      this.loading() && 'ui-button-loading',
    ]
      .filter(Boolean)
      .join(' ');
  });

  /** Tracé SVG de l'icône (attribut `d`), ou `null` s'il n'y a pas d'icône. */
  protected readonly iconPath = computed(() => {
    const icon = this.icon();
    return icon ? ICONS[icon] : null;
  });

  protected readonly iconClass = computed(() => `ui-button-icon ui-button-icon-${this.iconPos()}`);
}
