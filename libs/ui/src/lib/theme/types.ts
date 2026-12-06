// --- Briques ---------------------------------------------------------------

/** Les 11 nuances d'une palette, de la plus claire à la plus foncée. */
export const PALETTE_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type PaletteShade = (typeof PALETTE_SHADES)[number]; // 50 | 100 | … | 950
export type Palette = Record<PaletteShade, string>;

/** Palette des gris (`semantic.surface`) : les 11 nuances + `0` (le blanc pur des fonds). */
export type SurfacePalette = Palette & { 0: string };

/** Une feuille : '#10b981', '{emerald.500}', '1px', 0.2… */
export type TokenValue = string | number;

/** Un arbre de tokens de profondeur quelconque (type récursif). */
export type TokenTree = { [key: string]: TokenValue | TokenTree };

/** Les tokens qui changent selon le thème clair / sombre. */
export type ColorScheme = { light?: TokenTree; dark?: TokenTree };

export type BorderRadiusScale = Record<'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl', string>;

// --- Les 3 niveaux ------------------------------------------------------------

/** Valeurs brutes, sans intention : palettes + borderRadius. */
export type PrimitiveTokens = TokenTree & { borderRadius?: BorderRadiusScale };

/** Intentions (primary, surface, focusRing, formField…) + variantes light/dark. */
export type SemanticTokens = TokenTree & { colorScheme?: ColorScheme };

/** Tokens d'UN composant (button, select…), qui peuvent aussi varier light/dark. */
export type ComponentTokens = TokenTree & { colorScheme?: ColorScheme };

export interface Preset {
  primitive: PrimitiveTokens;
  semantic: SemanticTokens;
  components?: Record<string, ComponentTokens>;
}

// --- Options du moteur --------------------------------------------------------

export interface ThemeOptions {
  /** Préfixe des variables CSS : 'dsl' → --dsl-primary-color. Défaut : 'dsl'. */
  prefix?: string;
  /** 'system' = prefers-color-scheme, une classe ('.dsl-dark') ou false = pas de dark. Défaut : 'system'. */
  darkModeSelector?: 'system' | (string & {}) | false;
  /** Encapsule le CSS généré dans un @layer. Défaut : false. */
  cssLayer?: false | { name: string; order: string };
}
// --- Configuration de provideDsl() ---------------------------------------------

/** Ce que l'app passe à `provideDsl({ … })` (même forme que `provideOptimus`). */
export interface DslConfig {
  theme: {
    preset: Preset;
    options?: ThemeOptions;
  };
}

// --- $dt() ---------------------------------------------------------------------

/** Ce que renvoie `$dt('primary.color')` (comme `$dt` d'Optimus). */
export interface DesignToken {
  /** Le chemin demandé : `'primary.color'`. */
  name: string;
  /** Prêt pour le CSS : `'var(--dsl-primary-color)'` (suit le préfixe et le dark mode). */
  variable: string;
  /**
   * La valeur brute écrite dans le preset : `'{primary.500}'`, `'#10b981'`…
   * `{ light, dark }` si le token est dans un colorScheme ; `undefined` s'il n'existe pas.
   */
  value: TokenValue | { light?: TokenValue; dark?: TokenValue } | undefined;
}
