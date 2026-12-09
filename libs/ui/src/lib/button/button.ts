import { Component, booleanAttribute, computed, input } from '@angular/core';
import { ICONS, type IconName } from '../icons/icons';

export type ButtonSeverity = 'primary' | 'secondary' | 'success' | 'danger';
export type ButtonVariant = 'outlined' | 'text';
export type ButtonSize = 'small' | 'large';
export type ButtonIconPos = 'left' | 'right';

const SIZE_CLASS: Record<ButtonSize, string> = { small: 'sm', large: 'lg' };

@Component({
  selector: 'ui-button',
  imports: [],
  templateUrl: './button.html',
  styleUrl: './button.scss',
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
