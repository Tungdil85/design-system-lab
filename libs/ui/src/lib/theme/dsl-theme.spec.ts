import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { DslTheme } from './dsl-theme';
import { definePreset } from './engine';
import { Lumen } from './presets/lumen';
import { provideDsl } from './provide-dsl';
import { DslConfig } from './types';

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
