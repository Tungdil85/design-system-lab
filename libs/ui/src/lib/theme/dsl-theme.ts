import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { DSL_CONFIG } from './dsl-config';
import { toCss } from './engine';

/**
 * Service du thème : garde le preset courant et écrit le CSS généré dans le <head>.
 *
 */
@Injectable({ providedIn: 'root' })
export class DslTheme {
  /** La config de provideDsl(). */
  private readonly config = inject(DSL_CONFIG);
  private readonly document = inject(DOCUMENT);

  // TODO étape 2 :
  // - `preset` : un signal initialisé avec this.config.theme.preset
  // - `css` : un computed qui appelle toCss(preset, options)
  // - un effect (dans le constructeur) qui écrit css() dans <style id="dsl-theme"> du <head>
  //   → document via inject(DOCUMENT) (importé de '@angular/core')

  readonly preset = signal(this.config.theme.preset);
  public readonly css = computed(() => toCss(this.preset(), this.config.theme.options));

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
  }
}
