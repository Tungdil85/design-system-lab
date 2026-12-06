import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DslTheme } from './dsl-theme';
import { definePreset } from './engine';
import { Lumen } from './presets/lumen';
import { provideDsl } from './provide-dsl';
import { DslConfig, Palette } from './types';

describe('DslTheme', () => {
  /** Configure TestBed avec provideDsl, crée le service et exécute les effects. */
  const setup = (config: DslConfig = { theme: { preset: Lumen } }) => {
    TestBed.configureTestingModule({ providers: [provideDsl(config)] });
    const theme = TestBed.inject(DslTheme);
    // Sans zone.js, les effects ne partent pas tout seuls : tick() les exécute.
    TestBed.tick();
    return theme;
  };

  const styleTags = () => document.head.querySelectorAll('style#dsl-theme');
  const styleText = () => document.getElementById('dsl-theme')?.textContent ?? '';

  // Le <head> est partagé entre les tests : on repart d'une page propre à chaque fois.
  afterEach(() => styleTags().forEach((el) => el.remove()));

  describe('preset et css', () => {
    it('expose le preset de la config dans un signal', () => {
      const theme = setup();
      expect(theme.preset()).toBe(Lumen);
    });

    it('calcule le CSS à partir du preset (computed)', () => {
      const theme = setup();
      expect(theme.css()).toContain('--dsl-emerald-500: #10b981;');
      expect(theme.css()).toContain('--dsl-primary-color: var(--dsl-primary-500);');
    });

    it('utilise les options de la config', () => {
      const theme = setup({ theme: { preset: Lumen, options: { prefix: 'acme', darkModeSelector: '.dsl-dark' } } });
      expect(theme.css()).toContain('--acme-primary-color');
      expect(theme.css()).toContain(':root.dsl-dark');
      expect(theme.css()).not.toContain('--dsl-');
    });
  });

  describe('updatePreset', () => {
    it('fusionne en profondeur : ne change que la nuance visée', () => {
      const theme = setup();
      theme.updatePreset({ semantic: { primary: { 500: '{red.500}' } } });
      TestBed.tick();

      expect(styleText()).toContain('--dsl-primary-500: var(--dsl-red-500);');
      expect(styleText()).toContain('--dsl-primary-400: var(--dsl-emerald-400);'); // les autres nuances restent
    });

    it('fusionne aussi dans colorScheme', () => {
      const theme = setup();
      theme.updatePreset({ semantic: { colorScheme: { light: { primary: { color: '{primary.600}' } } } } });

      expect(theme.css()).toContain('--dsl-primary-color: var(--dsl-primary-600);');
      expect(theme.css()).toContain('--dsl-primary-hover-color'); // le reste de light est conservé
      expect(theme.css()).toContain('var(--dsl-primary-400)'); // le dark est conservé
    });

    it('s’accumule : deux updatePreset successifs gardent les deux changements', () => {
      const theme = setup();
      theme.updatePreset({ semantic: { primary: { 500: '{red.500}' } } });
      theme.updatePreset({ semantic: { focusRing: { width: '4px' } } });

      expect(theme.css()).toContain('--dsl-primary-500: var(--dsl-red-500);');
      expect(theme.css()).toContain('--dsl-focus-ring-width: 4px;');
    });

    it('ne modifie pas Lumen', () => {
      const theme = setup();
      theme.updatePreset({ semantic: { primary: { 500: '{red.500}' } } });
      expect(Lumen.semantic.primary[500]).toBe('{emerald.500}');
    });
  });

  describe('updatePrimaryPalette', () => {
    it('change primary sans effacer le reste de semantic', () => {
      const theme = setup();
      const red = Object.fromEntries(
        [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((s) => [s, `{red.${s}}`]),
      ) as Palette;
      theme.updatePrimaryPalette(red);

      expect(theme.css()).toContain('--dsl-primary-500: var(--dsl-red-500);');
      expect(theme.css()).toContain('--dsl-focus-ring-width');
      expect(theme.css()).not.toContain('palette');
    });
  });

  describe('updateSurfacePalette', () => {
    const stone = {
      0: '#ffffff', 50: '{stone.50}', 100: '{stone.100}', 200: '{stone.200}', 300: '{stone.300}', 400: '{stone.400}',
      500: '{stone.500}', 600: '{stone.600}', 700: '{stone.700}', 800: '{stone.800}', 900: '{stone.900}', 950: '{stone.950}',
    };

    it('remplace les gris de semantic.surface', () => {
      const theme = setup();
      theme.updateSurfacePalette(stone);
      TestBed.tick();

      expect(styleText()).toContain('--dsl-surface-300: var(--dsl-stone-300);');
      expect(styleText()).not.toContain('var(--dsl-slate-300)');
    });

    it('ne crée pas de clé « palette » parasite', () => {
      const theme = setup();
      theme.updateSurfacePalette(stone);
      expect(theme.css()).not.toContain('palette');
    });

    it('garde le reste de semantic (primary, focusRing, colorScheme…)', () => {
      const theme = setup();
      theme.updateSurfacePalette(stone);
      expect(theme.css()).toContain('--dsl-primary-500: var(--dsl-emerald-500);');
      expect(theme.css()).toContain('--dsl-focus-ring-width');
      expect(theme.css()).toContain('--dsl-form-field-border-color: var(--dsl-surface-300);');
    });

    it('ne modifie pas Lumen', () => {
      const theme = setup();
      theme.updateSurfacePalette(stone);
      expect(Lumen.semantic.surface[300]).toBe('{slate.300}');
    });
  });

  describe('$dt', () => {
    it('donne le nom et la variable CSS d’un token', () => {
      const theme = setup();
      const token = theme.$dt('primary.color');
      expect(token.name).toBe('primary.color');
      expect(token.variable).toBe('var(--dsl-primary-color)');
    });

    it('suit le préfixe de la config', () => {
      const theme = setup({ theme: { preset: Lumen, options: { prefix: 'acme' } } });
      expect(theme.$dt('primary.color').variable).toBe('var(--acme-primary-color)');
    });

    it('value = la valeur brute du preset (token fixe)', () => {
      const theme = setup();
      expect(theme.$dt('emerald.500').value).toBe('#10b981');
      expect(theme.$dt('primary.500').value).toBe('{emerald.500}');
    });

    it('value = { light, dark } pour un token qui dépend du thème', () => {
      const theme = setup();
      expect(theme.$dt('primary.color').value).toEqual({ light: '{primary.500}', dark: '{primary.400}' });
    });

    it('fonctionne pour un token de composant', () => {
      const theme = setup({
        theme: { preset: definePreset(Lumen, { components: { button: { paddingX: '1rem' } } }) },
      });
      expect(theme.$dt('button.paddingX')).toEqual({
        name: 'button.paddingX',
        variable: 'var(--dsl-button-padding-x)',
        value: '1rem',
      });
    });

    it('value = undefined pour un token inconnu (la variable est quand même calculée)', () => {
      const theme = setup();
      expect(theme.$dt('nexiste.pas')).toEqual({
        name: 'nexiste.pas',
        variable: 'var(--dsl-nexiste-pas)',
        value: undefined,
      });
    });

    it('suit les changements du preset (lit le signal)', () => {
      const theme = setup();
      theme.updatePreset({ semantic: { primary: { 500: '{red.500}' } } });
      expect(theme.$dt('primary.500').value).toBe('{red.500}');
    });
  });

  describe('dark mode', () => {
    const STORAGE_KEY = 'dsl-dark-mode';
    const withClass = (darkModeSelector: string | false = '.dsl-dark'): DslConfig => ({
      theme: { preset: Lumen, options: { darkModeSelector } },
    });
    const html = () => document.documentElement;
    /** Simule la préférence système (jsdom n'a pas de matchMedia). */
    const mockSystemDark = (dark: boolean) =>
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: dark && query.includes('dark') }));

    afterEach(() => {
      localStorage.removeItem(STORAGE_KEY);
      html().classList.remove('dsl-dark', 'my-dark');
      vi.unstubAllGlobals();
    });

    it('toggleDarkMode pose puis retire la classe sur <html>', () => {
      const theme = setup(withClass());
      expect(theme.isDark()).toBe(false);

      theme.toggleDarkMode();
      TestBed.tick();
      expect(theme.isDark()).toBe(true);
      expect(html().classList.contains('dsl-dark')).toBe(true);

      theme.toggleDarkMode();
      TestBed.tick();
      expect(html().classList.contains('dsl-dark')).toBe(false);
    });

    it('mémorise le choix dans localStorage', () => {
      const theme = setup(withClass());
      theme.setDarkMode(true);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
      theme.setDarkMode(false);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('false');
    });

    it('au démarrage, relit le choix enregistré et repose la classe', () => {
      localStorage.setItem(STORAGE_KEY, 'true');
      const theme = setup(withClass());
      expect(theme.isDark()).toBe(true);
      expect(html().classList.contains('dsl-dark')).toBe(true);
    });

    it('le choix enregistré l’emporte sur la préférence système', () => {
      localStorage.setItem(STORAGE_KEY, 'false');
      mockSystemDark(true);
      expect(setup(withClass()).isDark()).toBe(false);
    });

    it('sans choix enregistré, suit prefers-color-scheme', () => {
      mockSystemDark(true);
      expect(setup(withClass()).isDark()).toBe(true);
    });

    it('sans choix enregistré et sans matchMedia : clair, sans planter', () => {
      expect(setup(withClass()).isDark()).toBe(false);
    });

    it('n’enregistre rien tant que l’utilisateur n’a pas choisi (on continue de suivre le système)', () => {
      mockSystemDark(true);
      setup(withClass());
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('utilise la classe de darkModeSelector', () => {
      const theme = setup(withClass('.my-dark'));
      theme.setDarkMode(true);
      TestBed.tick();
      expect(html().classList.contains('my-dark')).toBe(true);
      expect(html().classList.contains('dsl-dark')).toBe(false);
    });

    it('darkModeSelector "system" ou false : aucune classe posée', () => {
      for (const selector of ['system', false] as const) {
        TestBed.resetTestingModule();
        const theme = setup(withClass(selector));
        theme.setDarkMode(true);
        TestBed.tick();
        expect(html().className).toBe('');
      }
    });

    it('SSR : sans window (defaultView null), ne plante pas et n’écrit rien', () => {
      // Un document créé ainsi n'a pas de defaultView : comme côté serveur, pas de localStorage ni matchMedia.
      const serverDoc = document.implementation.createHTMLDocument('server');
      expect(serverDoc.defaultView).toBeNull();
      TestBed.configureTestingModule({
        providers: [provideDsl(withClass()), { provide: DOCUMENT, useValue: serverDoc }],
      });
      const theme = TestBed.inject(DslTheme);
      TestBed.tick();

      expect(theme.isDark()).toBe(false);
      theme.toggleDarkMode();
      TestBed.tick();
      expect(serverDoc.documentElement.classList.contains('dsl-dark')).toBe(true);
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });
  });

  describe('<style id="dsl-theme"> dans le <head>', () => {
    it('écrit le CSS dans un <style id="dsl-theme"> du <head>', () => {
      const theme = setup();
      expect(styleTags()).toHaveLength(1);
      expect(styleText()).toBe(theme.css());
    });

    it('utilise le DOCUMENT injecté (pas la variable globale `document`)', () => {
      // Un 2ᵉ document, distinct de la page : c'est ce qu'Angular fournit en SSR, par exemple.
      const fakeDoc = document.implementation.createHTMLDocument('fake');
      TestBed.configureTestingModule({
        providers: [provideDsl({ theme: { preset: Lumen } }), { provide: DOCUMENT, useValue: fakeDoc }],
      });
      TestBed.inject(DslTheme);
      TestBed.tick();

      expect(fakeDoc.head.querySelector('style#dsl-theme')).not.toBeNull();
      expect(styleTags()).toHaveLength(0); // rien n'a été écrit dans la vraie page
    });

    it('met à jour le <style> quand le preset change', () => {
      const theme = setup();
      expect(styleText()).not.toContain('var(--dsl-red-500)');

      theme.preset.set(definePreset(Lumen, { semantic: { primary: { 500: '{red.500}' } } }));
      TestBed.tick();

      expect(styleText()).toContain('--dsl-primary-500: var(--dsl-red-500);');
    });

    it('ne crée jamais un 2ᵉ <style> : il réutilise celui qui existe', () => {
      const theme = setup();
      theme.preset.set(definePreset(Lumen, { semantic: { primary: { 500: '{red.500}' } } }));
      TestBed.tick();
      theme.preset.set(Lumen);
      TestBed.tick();

      expect(styleTags()).toHaveLength(1);
    });

    it('réutilise un <style id="dsl-theme"> déjà présent dans la page (ex. rendu serveur)', () => {
      const existing = document.createElement('style');
      existing.id = 'dsl-theme';
      existing.textContent = '/* ancien thème */';
      document.head.appendChild(existing);

      const theme = setup();

      expect(styleTags()).toHaveLength(1);
      expect(document.getElementById('dsl-theme')).toBe(existing);
      expect(existing.textContent).toBe(theme.css());
    });
  });
});
