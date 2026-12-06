import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from '@angular/core';
import { DSL_CONFIG } from './dsl-config';
import { DslTheme } from './dsl-theme';
import { DslConfig } from './types';

/**
 * Point d'entrée du design system, à mettre dans `app.config.ts` :
 *
 *   providers: [provideDsl({ theme: { preset: Lumen } })]
 *
 * `EnvironmentProviders` (et pas `Provider[]`) : Angular refuse de les mettre dans les `providers`
 * d'un composant. Le thème est global : un seul pour toute l'app.
 */
export function provideDsl(config: DslConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    // 1. On range la config dans l'injecteur, pour que DslTheme puisse la lire.
    { provide: DSL_CONFIG, useValue: config },

    // 2. On force la création de DslTheme AU DÉMARRAGE.
    //    Sans ça, un service `providedIn: 'root'` n'est créé que si quelqu'un l'injecte :
    //    si aucun composant n'injecte DslTheme, son effect ne tourne jamais → page sans thème.
    provideEnvironmentInitializer(() => inject(DslTheme)),
  ]);
}
