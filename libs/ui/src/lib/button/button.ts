import { Component, booleanAttribute, computed, input }from '@angular/core';

export type ButtonSeverity = 'primary' | 'secondary' | 'success' | 'danger';
export type ButtonSize = 'small' | 'large';
@Component({
  selector: 'ui-button',
  imports: [],
  templateUrl: './button.html',
  styleUrl: './button.scss'
})
export class Button   {
  readonly label = input<string>('');
  readonly severity = input<ButtonSeverity>('primary');
  readonly variant = input<'outlined' | 'text' | undefined>(undefined);
  readonly size = input<ButtonSize | undefined>();
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(() => {
    const variant = this.variant();
    const size = this.size();

    return [
      'ui-button',
      `ui-button-${this.severity()}`,
      variant && `ui-button-${variant}`,
      size && `ui-button-${size === 'small' ? 'sm' : 'lg'}`,
      this.loading() && 'ui-button-loading',
    ]
      .filter(Boolean)
      .join(' ');
  });

}
