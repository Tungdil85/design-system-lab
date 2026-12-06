import { Component, inject } from '@angular/core';
import { DslTheme } from '@dsl/ui';

@Component({
  selector: 'app-theme',
  imports: [],
  templateUrl: './theme.html',
  styleUrl: './theme.scss'
})
export class Theme {

  protected readonly theme = inject(DslTheme);
  
}
