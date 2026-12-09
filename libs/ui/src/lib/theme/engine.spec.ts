import { describe, it, expect } from 'vitest';
import { componentTokens, definePreset, flatten, getPalette, getSurfacePalette, resolveValue, toCss, toCssVarName } from './engine';
import { Lumen } from './presets/lumen';
import { Preset } from './types';

describe('toCssVarName', () => {
  it('aplatit un chemin et le passe en kebab-case', () => {
    expect(toCssVarName('primary.hoverColor', 'dsl')).toBe('--dsl-primary-hover-color');
  });
  it('utilise le préfixe fourni', () => {
    expect(toCssVarName('primary.color', 'acme')).toBe('--acme-primary-color');
  });
});

describe('resolveValue', () => {
  it('transforme une référence de thème en variable CSS', () => {
    expect(resolveValue('{emerald.500}', 'dsl')).toBe('var(--dsl-emerald-500)');
  });
  it('laisse les valeurs hexadécimales inchangées', () => {
    expect(resolveValue('#fff', 'dsl')).toBe('#fff');
  });
  it('un nombre doit ressortir en string', () => {
    expect(resolveValue(42, 'dsl')).toBe('42');
  });
  it('résout une référence au milieu d’un texte', () => {
    expect(resolveValue('1px solid {surface.300}', 'dsl')).toBe('1px solid var(--dsl-surface-300)');
  });
  it('résout plusieurs références dans la même valeur', () => {
    expect(resolveValue('{surface.300} {primary.color}', 'dsl')).toBe(
      'var(--dsl-surface-300) var(--dsl-primary-color)',
    );
  });
});


describe('flatten', () => {
  it('aplatit un arbre de profondeur 2', () => {
    const tree = { a: { b: '1' } };
    const expected = [['a.b', '1']];
    expect(flatten(tree)).toEqual(expected);
  });
  it('aplatit un arbre de profondeur 3', () => {
    const tree = { a: { b: { c: '2' } } };
    const expected = [['a.b.c', '2']];
    expect(flatten(tree)).toEqual(expected);
  });
  it('retourne un tableau vide pour un arbre vide', () => {
    const tree = {};
    expect(flatten(tree)).toEqual([]);
  });
  it('ignore la clé réservée colorScheme (à tous les niveaux)', () => {
    const tree = { a: '1', colorScheme: { light: { b: '2' } }, c: { colorScheme: { dark: { d: '3' } }, e: '4' } };
    expect(flatten(tree)).toEqual([['a', '1'], ['c.e', '4']]);
  });
  it('ajoute un préfixe de chemin si on le fournit', () => {
    expect(flatten({ a: '1' }, 'button')).toEqual([['button.a', '1']]);
  });
  it('conserve les nombres', () => {
    expect(flatten({ a: 0.6 })).toEqual([['a', 0.6]]);
  });
});

// toCss(preset, options)	le bloc :root ; les 3 valeurs de darkModeSelector ; avec et sans cssLayer
describe('toCss', () => {
  const preset: Preset = {
    primitive: { emerald: { 500: '#10b981' }, borderRadius: { none: '0', xs: '2px', sm: '4px', md: '6px', lg: '8px', xl: '12px' } },
    semantic: {
      primary: { 500: '{emerald.500}' },
      colorScheme: {
        light: { primary: { color: '{primary.500}' } },
        dark: { primary: { color: '{primary.400}' } },
      },
    },
    components: {
      button: {
        paddingX: '1rem',
        colorScheme: { light: { background: '{primary.color}' }, dark: { background: '{surface.900}' } },
      },
    },
  };

  /** Le contenu du premier bloc `{ … }` qui suit `selector` ('' si absent : les toContain échoueront). */
  const block = (css: string, selector: string) => {
    const start = css.indexOf(selector);
    if (start === -1) return '';
    let depth = 0;
    for (let i = css.indexOf('{', start); i < css.length; i++) {
      if (css[i] === '{') depth++;
      if (css[i] === '}' && --depth === 0) return css.slice(css.indexOf('{', start) + 1, i);
    }
    return '';
  };

  it('génère le bloc :root avec les variables CSS', () => {
    const css = toCss({ primitive: {}, semantic: { primary: { color: '{emerald.500}' }, secondary: { color: '#fff' } } });

    // On vérifie le contenu, pas la mise en forme (espaces, retours à la ligne).
    expect(css).toMatch(/^:root \{/);
    expect(css).toContain('--dsl-primary-color: var(--dsl-emerald-500);');
    expect(css).toContain('--dsl-secondary-color: #fff;');
    expect(css.trim().endsWith('}')).toBe(true);
  });

  it('n’ajoute pas les niveaux primitive / semantic / components dans les noms', () => {
    const css = toCss(preset);
    expect(css).toContain('--dsl-emerald-500: #10b981;');
    expect(css).toContain('--dsl-border-radius-md: 6px;');
    expect(css).toContain('--dsl-primary-500: var(--dsl-emerald-500);');
    expect(css).toContain('--dsl-button-padding-x: 1rem;');
    expect(css).not.toMatch(/--dsl-(primitive|semantic|components)-/);
  });

  it('met colorScheme.light dans :root, sans « color-scheme » dans les noms', () => {
    const root = block(toCss(preset), ':root');
    expect(root).toContain('--dsl-primary-color: var(--dsl-primary-500);');
    expect(root).toContain('--dsl-button-background: var(--dsl-primary-color);');
    expect(toCss(preset)).not.toMatch(/--dsl-[a-z-]*(color-scheme|light|dark)/);
  });

  it('darkModeSelector "system" (défaut) → @media prefers-color-scheme', () => {
    const dark = block(toCss(preset), '@media (prefers-color-scheme: dark)');
    expect(dark).toContain(':root');
    expect(dark).toContain('--dsl-primary-color: var(--dsl-primary-400);');
    expect(dark).toContain('--dsl-button-background: var(--dsl-surface-900);');
  });

  it('darkModeSelector = une classe → :root.<classe>', () => {
    const css = toCss(preset, { darkModeSelector: '.dsl-dark' });
    expect(css).not.toContain('prefers-color-scheme');
    expect(block(css, ':root.dsl-dark')).toContain('--dsl-primary-color: var(--dsl-primary-400);');
  });

  it('darkModeSelector = false → aucun bloc dark', () => {
    const css = toCss(preset, { darkModeSelector: false });
    expect(css).not.toContain('prefers-color-scheme');
    expect(css).not.toContain('var(--dsl-primary-400)');
  });

  it('utilise le préfixe des options', () => {
    const css = toCss(preset, { prefix: 'acme' });
    expect(css).toContain('--acme-primary-500: var(--acme-emerald-500);');
    expect(css).not.toContain('--dsl-');
  });

  it('cssLayer → tout est enveloppé dans @layer, précédé de l’ordre des layers', () => {
    const css = toCss(preset, { cssLayer: { name: 'dsl', order: 'reset, dsl, app' } });
    expect(css.startsWith('@layer reset, dsl, app;')).toBe(true);
    const layer = block(css, '@layer dsl');
    expect(layer).toContain('--dsl-emerald-500: #10b981;');
    expect(layer).toContain('prefers-color-scheme: dark');
  });

  it('sans cssLayer → pas de @layer', () => {
    expect(toCss(preset)).not.toContain('@layer');
  });
});

//definePreset(base, overrides)	fusion profonde ; base n'est pas modifié (immutabilité)

describe('definePreset', () => {
  it('fusionne profondément deux presets', () => {
    const base = { primary: { color: '{emerald.500}' } };
    const overrides = { primary: { color: '{blue.500}' }, secondary: { color: '#fff' } };
    const expected = { primary: { color: '{blue.500}' }, secondary: { color: '#fff' } };
    expect(definePreset(base, overrides)).toEqual(expected);
  });
  it('ne modifie pas le preset de base', () => {
    const base = { primary: { color: '{emerald.500}' } };
    const overrides = { primary: { color: '{blue.500}' } };
    definePreset(base, overrides);
    expect(base).toEqual({ primary: { color: '{emerald.500}' } });
  });
  it("ne partage aucun objet imbriqué avec base (même les clés non surchargées)", () => {
    const base = { primary: { color: 'a' }, surface: { 0: '#fff' } };
    const result = definePreset(base, { primary: { color: 'b' } });
    result.surface[0] = '#000';
    expect(base.surface[0]).toBe('#fff');
    expect(result.surface).not.toBe(base.surface);
  });
  it('ne partage aucun objet imbriqué avec les overrides', () => {
    const overrides = { secondary: { color: '#fff' } };
    const result = definePreset({}, overrides) as { secondary: { color: string } };
    result.secondary.color = '#000';
    expect(overrides.secondary.color).toBe('#fff');
  });
  it('applique plusieurs overrides dans l’ordre (le dernier gagne)', () => {
    const result = definePreset({ a: { b: '1', c: '1' } }, { a: { b: '2' } }, { a: { b: '3' } });
    expect(result).toEqual({ a: { b: '3', c: '1' } });
  });
  it('une feuille remplace un objet, et un objet remplace une feuille', () => {
    expect(definePreset({ a: { b: '1' } }, { a: '2' })).toEqual({ a: '2' });
    expect(definePreset({ a: '1' }, { a: { b: '2' } })).toEqual({ a: { b: '2' } });
  });
  it('garde le type précis du preset de base', () => {
    const custom = definePreset(Lumen, { semantic: { primary: { 500: '{red.500}' } } });
    expect(custom.semantic.primary[500]).toBe('{red.500}');
    expect(custom.semantic.primary[400]).toBe('{emerald.400}');
    expect(Lumen.semantic.primary[500]).toBe('{emerald.500}');
  });
});
describe('getPalette', () => {
  it('fabrique les 11 nuances', () => {
    expect(Object.keys(getPalette('blue'))).toEqual(['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']);
  });
  it('produit des références vers la palette primitive, pas des couleurs', () => {
    const palette = getPalette('blue');
    expect(palette[50]).toBe('{blue.50}');
    expect(palette[500]).toBe('{blue.500}');
    expect(palette[950]).toBe('{blue.950}');
  });
  it('une fois dans un preset, la primaire pointe vers les variables de la palette choisie', () => {
    const css = toCss(definePreset(Lumen, { semantic: { primary: getPalette('blue') } }));
    expect(css).toContain('--dsl-primary-500: var(--dsl-blue-500);');
    expect(css).not.toContain('--dsl-primary-500: var(--dsl-emerald-500);');
  });
});

describe('getSurfacePalette', () => {
  it('ajoute la nuance 0 (blanc pur) aux références de la palette', () => {
    const surface = getSurfacePalette('zinc');
    expect(surface[0]).toBe('#ffffff');
    expect(surface[500]).toBe('{zinc.500}');
    expect(Object.keys(surface)).toHaveLength(12);
  });
});

describe('componentTokens', () => {
  it('préfixe chaque token avec le nom du composant', () => {
    expect(componentTokens('button', { borderRadius: '9999px' })).toEqual({ '--dsl-button-border-radius': '9999px' });
  });
  it('aplatit les sous-arbres (sévérité, taille)', () => {
    expect(componentTokens('button', { primary: { hoverBackground: 'red' }, sm: { paddingX: '1rem' } })).toEqual({
      '--dsl-button-primary-hover-background': 'red',
      '--dsl-button-sm-padding-x': '1rem',
    });
  });
  it('résout les références {…} en var()', () => {
    expect(componentTokens('button', { primary: { background: '{violet.500}' } })).toEqual({
      '--dsl-button-primary-background': 'var(--dsl-violet-500)',
    });
  });
  it('suit le préfixe', () => {
    expect(componentTokens('button', { gap: '{borderRadius.md}' }, 'acme')).toEqual({
      '--acme-button-gap': 'var(--acme-border-radius-md)',
    });
  });
  it('renvoie un objet vide sans dt', () => {
    expect(componentTokens('button', undefined)).toEqual({});
  });
});
