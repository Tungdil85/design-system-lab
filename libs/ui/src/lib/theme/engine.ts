import { PALETTE_SHADES, Palette, Preset, SurfacePalette, ThemeOptions, TokenTree, TokenValue } from './types';

/** Une variable aplatie : son chemin (`primary.hoverColor`) et sa valeur brute. */
export type FlatToken = [path: string, value: TokenValue];

/** Clé réservée : ses sous-arbres `light` / `dark` sont traités à part par `toCss`. */
const COLOR_SCHEME = 'colorScheme';

/** Vrai si la valeur est un sous-arbre (objet « simple »), faux si c'est une feuille. */
const isTree = (value: unknown): value is TokenTree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** `'primary.hoverColor'` → `'--dsl-primary-hover-color'` */
export const toCssVarName = (path: string, prefix: string) =>
  `--${prefix}-${path.replace(/\./g, '-').replace(/([A-Z])/g, '-$1').toLowerCase()}`;

/**
 * Remplace CHAQUE référence `{chemin}` par `var(--prefix-chemin)`, où qu'elle soit dans la valeur :
 * `'{emerald.500}'` → `'var(--dsl-emerald-500)'`, `'1px solid {surface.300}'` → `'1px solid var(--dsl-surface-300)'`.
 * Une valeur sans référence (`'#fff'`, `42`) ressort telle quelle, en chaîne.
 */
export const resolveValue = (value: TokenValue, prefix: string): string =>
  String(value).replace(/\{([^}]+)\}/g, (_match, path: string) => `var(${toCssVarName(path, prefix)})`);

/**
 * Aplatit un arbre de tokens en paires `[chemin, valeur]`.
 * Les sous-arbres `colorScheme` sont ignorés (voir `flattenScheme`).
 */
export const flatten = (tree: TokenTree, prefix = ''): FlatToken[] =>
  Object.entries(tree).flatMap(([key, value]): FlatToken[] => {
    if (key === COLOR_SCHEME) return [];
    const path = prefix ? `${prefix}.${key}` : key;
    return isTree(value) ? flatten(value, path) : [[path, value]];
  });

/**
 * Aplatit uniquement les tokens d'un mode (`light` ou `dark`), où qu'ils soient dans l'arbre :
 * `{ colorScheme: { dark: { primary: { color } } } }` → `[['primary.color', …]]`
 * (le chemin ne contient ni `colorScheme` ni `dark`).
 */
export const flattenScheme = (tree: TokenTree, mode: 'light' | 'dark', prefix = ''): FlatToken[] =>
  Object.entries(tree).flatMap(([key, value]): FlatToken[] => {
    if (!isTree(value)) return [];
    if (key === COLOR_SCHEME) {
      const scheme = value[mode];
      return isTree(scheme) ? flatten(scheme, prefix) : [];
    }
    return flattenScheme(value, mode, prefix ? `${prefix}.${key}` : key);
  });

/** Tous les tokens « fixes » d'un preset, sans les niveaux primitive / semantic / components dans les chemins. */
export const baseTokens = (preset: Preset): FlatToken[] => [
  ...flatten(preset.primitive),
  ...flatten(preset.semantic),
  ...Object.entries(preset.components ?? {}).flatMap(([name, tokens]) => flatten(tokens, name)),
];

/** Les tokens d'un mode (`light` / `dark`), pour semantic et chaque composant. */
export const schemeTokens = (preset: Preset, mode: 'light' | 'dark'): FlatToken[] => [
  ...flattenScheme(preset.semantic, mode),
  ...Object.entries(preset.components ?? {}).flatMap(([name, tokens]) => flattenScheme(tokens, mode, name)),
];

/** `selector { --a: …; --b: …; }` indenté de `indent` espaces. */
const ruleset = (selector: string, tokens: FlatToken[], prefix: string, indent = 0) => {
  const pad = ' '.repeat(indent);
  const lines = tokens.map(([path, value]) => `${pad}  ${toCssVarName(path, prefix)}: ${resolveValue(value, prefix)};`);
  return `${pad}${selector} {\n${lines.join('\n')}\n${pad}}`;
};

/** Le bloc dark selon `darkModeSelector`, ou `null` s'il n'y en a pas. */
const darkBlock = (tokens: FlatToken[], prefix: string, selector: NonNullable<ThemeOptions['darkModeSelector']>) => {
  if (selector === false || tokens.length === 0) return null;
  if (selector === 'system') {
    return `@media (prefers-color-scheme: dark) {\n${ruleset(':root', tokens, prefix, 2)}\n}`;
  }
  // Une classe (`.dsl-dark`) s'applique sur <html> : `:root.dsl-dark`. Tout autre sélecteur est pris tel quel.
  return ruleset(selector.startsWith('.') ? `:root${selector}` : selector, tokens, prefix);
};

/**
 * Transforme un preset en feuille de style :
 * `:root { primitifs, sémantiques, composants, colorScheme.light }` + bloc dark + `@layer` optionnel.
 */
export const toCss = (preset: Preset, options: ThemeOptions = {}): string => {
  const { prefix = 'dsl', darkModeSelector = 'system', cssLayer = false } = options;

  const root = ruleset(':root', [...baseTokens(preset), ...schemeTokens(preset, 'light')], prefix);
  const dark = darkBlock(schemeTokens(preset, 'dark'), prefix, darkModeSelector);
  const css = [root, dark].filter((block): block is string => block !== null).join('\n\n');

  if (!cssLayer) return css;
  const indented = css.replace(/^/gm, '  ');
  return `@layer ${cssLayer.order};\n\n@layer ${cssLayer.name} {\n${indented}\n}`;
};

/**
 * Fusion profonde de `source` dans `target`, SANS rien modifier ni partager :
 * chaque sous-arbre du résultat est un objet neuf (même ceux que `source` ne touche pas).
 */
const deepMerge = (target: TokenTree, source: TokenTree): TokenTree => {
  const result: TokenTree = {};
  // 1. On recopie target en profondeur (pas de `...target` : il partagerait les sous-objets).
  for (const [key, value] of Object.entries(target)) {
    result[key] = isTree(value) ? deepMerge(value, {}) : value;
  }
  // 2. On applique source par-dessus : objet + objet = fusion, sinon la valeur de source remplace.
  for (const [key, value] of Object.entries(source)) {
    const current = result[key];
    result[key] = isTree(value) ? deepMerge(isTree(current) ? current : {}, value) : value;
  }
  return result;
};

/**
 * Crée un nouveau preset à partir de `base` et d'un ou plusieurs overrides (le dernier gagne),
 * comme `definePreset` d'Optimus. `base` et les overrides ne sont jamais modifiés.
 * Le type de `base` est conservé : `definePreset(Lumen, …)` reste typé comme `Lumen`.
 */
export const definePreset = <T extends object>(base: T, ...overrides: TokenTree[]): T =>
  overrides.reduce(
    (acc, override) => deepMerge(acc, override),
    deepMerge(base as unknown as TokenTree, {}),
  ) as unknown as T;

/**
 * Prend en entrée un nom de couleur et retourne la palette correspondante :
 * `getPalette('blue')` → `{ 50: '{blue.50}', …, 950: '{blue.950}' }`.
 * Ce sont des références vers la palette primitive, pas des couleurs copiées.
 */
export const getPalette = (color: string): Palette =>
  Object.fromEntries(PALETTE_SHADES.map((shade) => [shade, `{${color}.${shade}}`])) as Palette;

/** Les mêmes références, plus `0` : le blanc pur des fonds, absent des palettes primitives. */
export const getSurfacePalette = (color: string): SurfacePalette => ({
  0: '#ffffff',
  ...getPalette(color),
});

/**
 * Tokens d'UNE instance (input `dt` d'un composant) → variables CSS à poser sur son hôte.
 * `componentTokens('button', { borderRadius: '9999px', primary: { background: '{violet.500}' } })`
 * → `{ '--dsl-button-border-radius': '9999px', '--dsl-button-primary-background': 'var(--dsl-violet-500)' }`.
 * Les variables CSS sont héritées : posées sur l'hôte, elles l'emportent sur `:root` pour ce composant seul.
 * Pas de `colorScheme` ici : une surcharge locale vaut pour les deux modes.
 */
export const componentTokens = (component: string, dt: TokenTree | undefined, prefix = 'dsl'): Record<string, string> =>
  Object.fromEntries(
    flatten(dt ?? {}).map(([path, value]) => [toCssVarName(`${component}.${path}`, prefix), resolveValue(value, prefix)]),
  );
