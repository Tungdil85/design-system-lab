import { Component, inject } from '@angular/core';
import { DslTheme, getPalette, getSurfacePalette } from '@dsl/ui';

@Component({
  selector: 'app-theme',
  imports: [],
  templateUrl: './theme.html',
  styleUrl: './theme.scss',
})
export class Theme {
  protected readonly theme = inject(DslTheme);

  /** Noms des palettes de `Lumen.primitive` : seules celles-là existent en variables CSS. */
  protected readonly primaryColors = ['emerald', 'blue', 'violet', 'red'] as const;
  protected readonly surfaceColors = ['slate', 'zinc', 'stone'] as const;

  setPrimaryColor(color: string) {
    this.theme.updatePrimaryPalette(getPalette(color));
  }

  setSurfaceColor(color: string) {
    this.theme.updateSurfacePalette(getSurfacePalette(color));
  }
}
