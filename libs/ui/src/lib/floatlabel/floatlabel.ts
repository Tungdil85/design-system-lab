import { Component, input, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'ui-floatlabel',
  imports: [],
  templateUrl: './floatlabel.html',
  styleUrl: './floatlabel.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'ui-floatlabel',
    '[class.ui-floatlabel-on]': 'variant() === "on"',
    '[class.ui-floatlabel-over]': 'variant() === "over"',
  }
})
export class FloatLabel {
  readonly variant = input<'over' | 'on'>('over');
}
