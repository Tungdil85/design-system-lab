import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DSL_CONFIG } from './dsl-config';
import { DslTheme } from './dsl-theme';
import { Lumen } from './presets/lumen';
import { provideDsl } from './provide-dsl';

describe('provideDsl', () => {
  it('range la config dans l’injecteur', () => {
    const config = { theme: { preset: Lumen, options: { prefix: 'acme' } } };
    TestBed.configureTestingModule({ providers: [provideDsl(config)] });

    expect(TestBed.inject(DSL_CONFIG)).toBe(config);
  });

  it('crée DslTheme au démarrage, même si personne ne l’injecte', () => {
    let created = false;
    TestBed.configureTestingModule({
      providers: [
        provideDsl({ theme: { preset: Lumen } }),
        // On remplace DslTheme par une factory qui note sa création (elle tourne dans le contexte d'injection).
        { provide: DslTheme, useFactory: () => ((created = true), new DslTheme()) },
      ],
    });

    // Rien n'injecte DslTheme ici : on ne fait que démarrer l'injecteur racine.
    TestBed.inject(DSL_CONFIG);
    expect(created).toBe(true);
  });
});
