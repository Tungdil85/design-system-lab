import { InjectionToken } from '@angular/core';
import { DslConfig } from './types';

/**
 * La config passée à `provideDsl()`, rangée dans l'injecteur.
 * Un InjectionToken sert à injecter une VALEUR (ici un objet) : `inject(DSL_CONFIG)`.
 * On ne peut pas injecter une interface TypeScript, elle n'existe plus à l'exécution.
 *
 * Fichier séparé : provide-dsl.ts et dsl-theme.ts en ont besoin tous les deux,
 * sans qu'ils aient à s'importer l'un l'autre (pas de cycle d'imports).
 */
export const DSL_CONFIG = new InjectionToken<DslConfig>('DSL_CONFIG');
