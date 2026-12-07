import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { DSL_CONFIG } from './dsl-config';
import { baseTokens, definePreset, schemeTokens, toCss, toCssVarName } from './engine';
import { DesignToken, Palette, Preset, SurfacePalette, TokenTree } from './types';

/** Clé localStorage du choix clair / sombre de l'utilisateur. */
const DARK_MODE_STORAGE_KEY = 'dsl-dark-mode';

/**
 * Service du thème : garde le preset courant, écrit le CSS généré dans le <head>
 * et gère le mode sombre (classe sur <html> + choix mémorisé).
 */
@Injectable({ providedIn: 'root' })
export class DslTheme {

  /** La config de provideDsl(). */
  private readonly config = inject(DSL_CONFIG);
  private readonly document = inject(DOCUMENT);
  /**
   * `window`, via le DOCUMENT injecté. Vaut `null` côté serveur (SSR) : on écrit donc toujours
   * `this.window?.…` pour localStorage / matchMedia, au lieu des globales qui planteraient sur Node.
   */
  private readonly window = this.document.defaultView;

  readonly preset = signal(this.config.theme.preset);
  readonly css = computed(() => toCss(this.preset(), this.config.theme.options));

  /**
   * La classe à poser sur <html> en mode sombre, déduite de `darkModeSelector` :
   * `'.dsl-dark'` → `'dsl-dark'`. `null` si le dark ne passe pas par une classe ('system' ou false).
   */
  private readonly darkClass = (() => {
    const selector = this.config.theme.options?.darkModeSelector ?? 'system';
    return typeof selector === 'string' && selector.startsWith('.') ? selector.slice(1) : null;
  })();

  /** Modifiable seulement ici : de l'extérieur, on passe par setDarkMode / toggleDarkMode. */
  private readonly _isDark = signal(this.initialDarkMode());
  /** Le mode sombre est-il actif ? (lecture seule) */
  readonly isDark = this._isDark.asReadonly();

  constructor() {
    effect(() => {
      const styleId = 'dsl-theme';
      let styleEl = this.document.getElementById(styleId) as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = this.document.createElement('style');
        styleEl.id = styleId;
        this.document.head.appendChild(styleEl);
      }
      styleEl.textContent = this.css();
    });

    // Synchronise le signal avec le DOM : la classe suit isDark, quel que soit qui l'a changé.
    effect(() => {
      if (this.darkClass) {
        this.document.documentElement.classList.toggle(this.darkClass, this._isDark());
      }
    });
  }

  public usePreset(preset: Preset) {
    this.preset.set(preset);
  }

  /**
   * Fusionne un morceau de preset dans le preset courant, à TOUS les niveaux (via definePreset) :
   * `updatePreset({ semantic: { primary: { 500: '{red.500}' } } })` ne change que cette nuance.
   */
  public updatePreset(partial: TokenTree) {
    this.preset.update((current) => definePreset(current, partial));
  }

  public updatePrimaryPalette(palette: Palette) {
    this.updatePreset({
      semantic: {
        primary: palette
      }
    });
  }

  /** Remplace les gris (fonds, bordures, texte) : `semantic.surface` reçoit la nouvelle palette. */
  public updateSurfacePalette(surfacePalette: SurfacePalette) {
    this.updatePreset({ semantic: { surface: surfacePalette } });
  }

  /** Choix explicite de l'utilisateur : appliqué ET mémorisé (il l'emportera sur le système au prochain chargement). */
  public setDarkMode(dark: boolean) {
    this._isDark.set(dark);
    this.window?.localStorage?.setItem(DARK_MODE_STORAGE_KEY, String(dark));
  }

  public toggleDarkMode() {
    this.setDarkMode(!this._isDark());
  }

  /** Valeur de départ : le choix enregistré, sinon la préférence système, sinon clair. Sans `window` (SSR) : clair. */
  private initialDarkMode(): boolean {
    const stored = this.window?.localStorage?.getItem(DARK_MODE_STORAGE_KEY);
    if (stored === 'true' || stored === 'false') return stored === 'true';
    return this.window?.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  }

  /**
   * Retrouve un token depuis le code TS : `$dt('primary.color')` →
   * `{ name: 'primary.color', variable: 'var(--dsl-primary-color)', value: { light: '{primary.500}', dark: '{primary.400}' } }`.
   * Lit le signal `preset` : utilisé dans un template ou un computed, il se met à jour quand le preset change.
   */
  public $dt(path: string): DesignToken {
    const prefix = this.config.theme.options?.prefix ?? 'dsl';
    const preset = this.preset();
    const find = (tokens: [string, unknown][]) => tokens.find(([p]) => p === path)?.[1] as DesignToken['value'];

    const base = find(baseTokens(preset));
    const light = find(schemeTokens(preset, 'light'));
    const dark = find(schemeTokens(preset, 'dark'));
    const scheme = light === undefined && dark === undefined ? undefined : { light, dark } as DesignToken['value'];

    return { name: path, variable: `var(${toCssVarName(path, prefix)})`, value: scheme ?? base };
  }
}
