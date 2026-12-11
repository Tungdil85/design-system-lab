import { describe, expect, it } from 'vitest';
import { baseTokens, flatten, schemeTokens, toCss } from '../engine';
import { Preset } from '../types';
import { Lumen } from './lumen';

// `satisfies` garde le type EXACT de Lumen : tant que `components` n'y est pas écrit, `Lumen.components`
// ne compile même pas. On le relit comme un Preset (où `components` est optionnel) pour que les tests
// échouent proprement au lieu de casser la compilation.
const preset: Preset = Lumen;

/** Le chemin existe-t-il dans cette liste de tokens aplatis ? */
const has = (tokens: [string, unknown][], path: string) => tokens.some(([p]) => p === path);

// Mini-étape 6 : l'opacité d'un élément désactivé est une décision GLOBALE (boutons, champs, cases…) → sémantique.
describe('Lumen — sémantique', () => {
  it('déclare semantic.disabledOpacity', () => {
    expect(has(baseTokens(Lumen), 'disabledOpacity')).toBe(true);
  });
});

// Mini-étape 3b : les tokens de composant du bouton (`components.button` dans le preset).
describe('Lumen — tokens du bouton', () => {
  it('déclare des tokens pour le composant button', () => {
    expect(preset.components?.['button']).toBeDefined();
  });

  it.each(['paddingX', 'paddingY', 'borderRadius', 'gap', 'fontWeight'])(
    'déclare le token de forme button.%s (identique en light et en dark)',
    (token) => {
      expect(has(baseTokens(Lumen), `button.${token}`)).toBe(true);
    },
  );

  const severities = ['primary', 'secondary', 'success', 'danger'] as const;
  const colorTokens = ['background', 'hoverBackground', 'activeBackground', 'borderColor', 'color'] as const;

  describe.each(['light', 'dark'] as const)('en %s', (mode) => {
    it.each(severities.flatMap((severity) => colorTokens.map((token) => [severity, token])))(
      'déclare button.%s.%s',
      (severity, token) => {
        expect(has(schemeTokens(Lumen, mode), `button.${severity}.${token}`)).toBe(true);
      },
    );
  });

  // Mini-étape 4 : les variantes outlined et text, déclinées par severity.
  // Fond transparent au repos : seuls le survol, l'appui, la bordure (outlined) et le texte ont une couleur.
  const variantTokens = {
    outlined: ['hoverBackground', 'activeBackground', 'borderColor', 'color'],
    text: ['hoverBackground', 'activeBackground', 'color'],
  } as const;

  describe.each(['light', 'dark'] as const)('variantes en %s', (mode) => {
    it.each(
      (['outlined', 'text'] as const).flatMap((variant) =>
        severities.flatMap((severity) => variantTokens[variant].map((token) => [variant, severity, token])),
      ),
    )('déclare button.%s.%s.%s', (variant, severity, token) => {
      expect(has(schemeTokens(Lumen, mode), `button.${variant}.${severity}.${token}`)).toBe(true);
    });
  });

  // Mini-étape 5 : la taille ne dépend pas du mode → tokens de base, hors colorScheme.
  it.each(['fontSize', 'sm.fontSize', 'sm.paddingX', 'sm.paddingY', 'lg.fontSize', 'lg.paddingX', 'lg.paddingY'])(
    'déclare le token de taille button.%s',
    (token) => {
      expect(has(baseTokens(Lumen), `button.${token}`)).toBe(true);
    },
  );

  it('génère les variables CSS --dsl-button-*', () => {
    const css = toCss(Lumen);
    expect(css).toContain('--dsl-button-padding-x:');
    expect(css).toContain('--dsl-button-primary-background:');
    expect(css).toContain('--dsl-button-danger-hover-background:');
    expect(css).toContain('--dsl-button-outlined-primary-border-color:');
    expect(css).toContain('--dsl-button-text-danger-hover-background:');
    expect(css).toContain('--dsl-button-sm-padding-x:');
    expect(css).toContain('--dsl-button-lg-font-size:');
  });

  it("n'écrit aucune couleur en dur : le composant ne fait que référencer des tokens ({…})", () => {
    const button = preset.components?.['button'] ?? {};
    const values = [
      ...flatten(button),
      ...schemeTokens({ primitive: {}, semantic: {}, components: { button } }, 'light'),
      ...schemeTokens({ primitive: {}, semantic: {}, components: { button } }, 'dark'),
    ].map(([, value]) => String(value));

    const hardcodedColors = values.filter((value) => /#[0-9a-f]{3,8}\b|rgb|hsl/i.test(value));
    expect(hardcodedColors).toEqual([]);
  });
});

describe('Lumen — palette amber (warn)', () => {
  it('déclare les 11 nuances amber', () => {
    expect(has(baseTokens(Lumen), 'amber.50')).toBe(true);
    expect(has(baseTokens(Lumen), 'amber.950')).toBe(true);
  });
});

describe('Lumen — tokens du message', () => {
  it.each(['paddingX', 'paddingY', 'gap', 'borderRadius', 'fontSize', 'fontWeight', 'sm.fontSize', 'sm.paddingX', 'sm.paddingY', 'lg.fontSize', 'lg.paddingX', 'lg.paddingY'])(
    'déclare message.%s (identique en light et en dark)',
    (token) => {
      expect(has(baseTokens(Lumen), `message.${token}`)).toBe(true);
    },
  );

  const severities = ['info', 'success', 'warn', 'error'] as const;

  describe.each(['light', 'dark'] as const)('en %s', (mode) => {
    const tokens = schemeTokens(Lumen, mode);
    it.each(
      severities.flatMap((s) => [
        `${s}.background`,
        `${s}.borderColor`,
        `${s}.color`,
        `outlined.${s}.borderColor`,
        `outlined.${s}.color`,
        `simple.${s}.color`,
      ]),
    )('déclare message.%s', (path) => {
      expect(has(tokens, `message.${path}`)).toBe(true);
    });
  });

  it("n'écrit aucune couleur en dur (que des références vers les palettes)", () => {
    const values = flatten(preset.components?.['message'] ?? {}).map(([, v]) => String(v));
    expect(values.filter((v) => /#|rgb|hsl/.test(v))).toEqual([]);
  });
});

// Étape 3, mini-étape 2 : les tailles des champs (sémantique, partagées par tous les champs du DS).
describe('Lumen — tailles des champs (formField)', () => {
  it.each(['fontSize', 'sm.fontSize', 'sm.paddingX', 'sm.paddingY', 'lg.fontSize', 'lg.paddingX', 'lg.paddingY'])(
    'déclare formField.%s',
    (token) => {
      expect(has(baseTokens(Lumen), `formField.${token}`)).toBe(true);
    },
  );
});

// Étape 3, mini-étape 4 : les couleurs du label flottant (sémantique : un label de champ, pas un composant).
describe('Lumen — couleurs du label flottant (formField)', () => {
  describe.each(['light', 'dark'] as const)('en %s', (mode) => {
    it.each(['floatLabelColor', 'floatLabelFocusColor', 'floatLabelInvalidColor'])('déclare formField.%s', (token) => {
      expect(has(schemeTokens(Lumen, mode), `formField.${token}`)).toBe(true);
    });
  });
});

// Étape 4.1 : les tokens de ui-checkbox. Ils pointent vers des tokens sémantiques (formField.*, primary.*)
// qui changent DÉJÀ avec le mode : pas besoin de colorScheme ici, light et dark suivent tout seuls.
describe('Lumen — tokens de la checkbox', () => {
  it.each([
    'size',
    'borderRadius',
    'iconSize',
    'background',
    'borderColor',
    'hoverBorderColor',
    'checkedBackground',
    'checkedBorderColor',
    'checkedHoverBackground',
    'iconColor',
    'invalidBorderColor',
  ])('déclare checkbox.%s', (token) => {
    expect(has(baseTokens(Lumen), `checkbox.${token}`)).toBe(true);
  });

  it("n'écrit aucune couleur en dur", () => {
    const values = flatten(preset.components?.['checkbox'] ?? {}).map(([, v]) => String(v));
    expect(values.filter((v) => /#|rgb|hsl/.test(v))).toEqual([]);
  });
});

// Étape 4.3 : les tokens de ui-radiobutton. Même logique que la checkbox (tout pointe vers du sémantique),
// avec un rond (pas de borderRadius) et un point central (iconSize) au lieu d'une coche.
describe('Lumen — tokens du radiobutton', () => {
  it.each([
    'size',
    'iconSize',
    'background',
    'borderColor',
    'hoverBorderColor',
    'checkedBackground',
    'checkedBorderColor',
    'checkedHoverBackground',
    'iconColor',
    'invalidBorderColor',
  ])('déclare radiobutton.%s', (token) => {
    expect(has(baseTokens(Lumen), `radiobutton.${token}`)).toBe(true);
  });

  it("n'écrit aucune couleur en dur", () => {
    const values = flatten(preset.components?.['radiobutton'] ?? {}).map(([, v]) => String(v));
    expect(values.filter((v) => /#|rgb|hsl/.test(v))).toEqual([]);
  });
});

// Étape 4.4 : ui-select. Le déclencheur réutilise formField (il doit ressembler à un inputText) :
// le composant ne déclare que ce qui lui est propre (le chevron, l'espacement).
describe('Lumen — tokens du select', () => {
  it.each([
    'gap',
    'dropdownIconSize',
    'dropdownIconColor',
    'clearIconColor',
    'overlayBackground',
    'overlayBorderColor',
    'overlayColor',
    'overlayBorderRadius',
    'overlayPadding',
    'overlayMaxHeight',
    'optionPaddingX',
    'optionPaddingY',
    'optionBorderRadius',
    'optionSelectedBackground',
    'optionSelectedColor',
  ])('déclare select.%s', (token) => {
    expect(has(baseTokens(Lumen), `select.${token}`)).toBe(true);
  });

  it("n'écrit aucune couleur en dur", () => {
    const values = flatten(preset.components?.['select'] ?? {}).map(([, v]) => String(v));
    expect(values.filter((v) => /#|rgb|hsl/.test(v))).toEqual([]);
  });
});

// Étape 5 : ui-stepper et ui-toast.
describe('Lumen — tokens du stepper', () => {
  it.each([
    'gap',
    'separatorSize',
    'separatorColor',
    'separatorActiveColor',
    'badgeSize',
    'badgeBackground',
    'badgeBorderColor',
    'badgeColor',
    'activeBadgeBackground',
    'activeBadgeColor',
    'completedBadgeBackground',
    'completedBadgeColor',
    'invalidColor',
    'labelColor',
    'activeLabelColor',
    'panelPaddingY',
  ])('déclare stepper.%s', (token) => {
    expect(has(baseTokens(Lumen), `stepper.${token}`)).toBe(true);
  });

  it("n'écrit aucune couleur en dur", () => {
    const values = flatten(preset.components?.['stepper'] ?? {}).map(([, v]) => String(v));
    expect(values.filter((v) => /#|rgb|hsl/.test(v))).toEqual([]);
  });
});

describe('Lumen — tokens du toast', () => {
  it.each(['width', 'offset', 'gap', 'paddingX', 'paddingY', 'borderRadius', 'summaryFontWeight', 'detailFontSize', 'zIndex'])(
    'déclare toast.%s',
    (token) => {
      expect(has(baseTokens(Lumen), `toast.${token}`)).toBe(true);
    },
  );

  it.each(['light', 'dark'])('déclare les 4 severities en %s', (scheme) => {
    const toast = preset.components?.['toast'] as { colorScheme: Record<string, Record<string, unknown>> };
    expect(Object.keys(toast.colorScheme[scheme])).toEqual(['info', 'success', 'warn', 'error']);
  });

  it("n'écrit aucune couleur en dur", () => {
    const values = flatten(preset.components?.['toast'] ?? {}).map(([, v]) => String(v));
    expect(values.filter((v) => /#|rgb|hsl/.test(v))).toEqual([]);
  });
});
