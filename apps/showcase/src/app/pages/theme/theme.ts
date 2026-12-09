import { Component, computed, inject } from '@angular/core';
import { DslTheme, PALETTE_SHADES, getPalette, getSurfacePalette, Button, Message } from '@dsl/ui';

/** Les tokens sémantiques montrés dans le tableau (ceux qui changent entre light et dark). */
const SEMANTIC_TOKENS = [
  'primary.color',
  'primary.hoverColor',
  'primary.contrastColor',
  'text.color',
  'text.mutedColor',
  'content.background',
  'content.borderColor',
  'highlight.background',
  'highlight.color',
  'formField.background',
  'formField.borderColor',
  'formField.focusBorderColor',
  'formField.invalidBorderColor',
];

@Component({
  selector: 'app-theme',
  imports: [Button, Message],
  templateUrl: './theme.html',
  styleUrl: './theme.scss',
})
export class Theme {
  protected readonly theme = inject(DslTheme);

  /** Noms des palettes de `Lumen.primitive` : seules celles-là existent en variables CSS. */
  protected readonly primaryColors = ['emerald', 'blue', 'violet', 'red'] as const;
  protected readonly surfaceColors = ['slate', 'zinc', 'stone'] as const;

  protected readonly shades = PALETTE_SHADES;

  /**
   * Une ligne par palette : les primitives (déduites du preset, sans `borderRadius`)
   * puis `primary` et `surface`, les deux qui bougent avec les sélecteurs.
   * computed : recalculé seulement quand le preset change, pas à chaque rendu.
   */
  protected readonly paletteRows = computed(() => {
    const primitives = Object.keys(this.theme.preset().primitive).filter((name) => name !== 'borderRadius');
    return [...primitives, 'primary', 'surface'].map((name) => ({
      name,
      swatches: PALETTE_SHADES.map((shade) => ({ shade, variable: this.theme.$dt(`${name}.${shade}`).variable })),
    }));
  });

  /** Une ligne par token sémantique, avec sa valeur light et dark telle qu'écrite dans le preset. */
  protected readonly semanticRows = computed(() =>
    SEMANTIC_TOKENS.map((path) => {
      const { variable, value } = this.theme.$dt(path);
      const scheme = typeof value === 'object' ? value : { light: value, dark: value };
      return { path, variable, light: scheme?.light ?? '—', dark: scheme?.dark ?? '—' };
    }),
  );

  setPrimaryColor(color: string) {
    this.theme.updatePrimaryPalette(getPalette(color));
  }

  setSurfaceColor(color: string) {
    this.theme.updateSurfacePalette(getSurfacePalette(color));
  }
}
