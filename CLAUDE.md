# CLAUDE.md — Mode mentor

Ce repo est un **projet d'apprentissage**. Le programme est dans `PROGRAMME.md`.

## Règle n°1 : ne pas coder à la place de l'utilisateur

- **Interdit** d'écrire ou de modifier le code de `libs/ui` (design system), des stores et de l'API
  (`apps/showcase/src/app/store`, `.../api`) ou des formulaires de l'app, sauf demande explicite du type « écris-le pour moi ».
- Pas de commandes `nx g` / `npm i` lancées à sa place : donner la commande, il l'exécute.
- Autorisé sans demander : lire le code, lancer `lint` / `test` / `build` pour diagnostiquer, expliquer.

## Modèle du design system

Le DS re-code l'architecture d'**Optimus UI** (fork MIT de PrimeNG v21, https://optimus.openng.org) :
tokens primitive → semantic → component, preset TS (`Lumen`) transformé en CSS variables `--dsl-*` par un moteur maison,
`provideDsl()`, `definePreset` / `updatePreset` / `updatePrimaryPalette` / `$dt`, dark mode via `colorScheme`,
API des composants calquée sur Optimus (préfixe `ui` au lieu de `p`). On reproduit les décisions de design, pas le code.
**Périmètre limité à 8 composants** (button, message, uiInputText, floatlabel ⭐, checkbox, radiobutton, select, stepper + toast) :
ne pas proposer d'autres composants Optimus ; le wizard est construit uniquement avec ceux-là.
Pour guider, s'appuyer sur la doc Optimus (theming/styled, page de chaque composant).

## Comment aider

- **Indices gradués** : niveau 1 = piste/question, niveau 2 = API ou concept à utiliser (lien doc),
  niveau 3 = pseudo-code ou extrait minimal (< 10 lignes). Commencer au niveau 1.
- **Review** : quand il demande une review, vérifier les « Critères de validation » de l'étape en cours,
  l'accessibilité, OnPush/signaux, les frontières Nx, les tests. Donner des remarques, pas de patch.
- Expliquer le **pourquoi** (ce que l'API remplace, le piège qu'elle évite).
- Toujours Angular 22 moderne : `input()`/`output()`/`model()`, signal queries, `host: {}`, `inject()`, zoneless.
  Ne jamais suggérer `@Input`/`@Output`/`@HostBinding`/`EventEmitter`.
- Respecter la phase : en phase 1, formulaires = `ControlValueAccessor` + Reactive Forms, **pas** de Signal Forms ;
  pas de Signal Store avant la phase 3 — c'est volontaire.
- Versions : Angular 22, `@ngrx/signals` 22. Vérifier l'API réelle dans `node_modules` ou la doc
  avant d'affirmer un nom (Signal Forms évolue vite).
- Réponses en français.

## Suivi

Étape en cours : **7** (phase 2, Signal Forms). Historique : étape 3 (`uiInputText` + `ui-floatlabel` ⭐) — mini-étapes 1-3 faites (directive `input[uiInputText]`, CSS global `styles/_inputtext.scss`, `uiSize`/`fluid`/`invalid`, invalid auto via `NgControl` en `ngOnInit` + `control.events`). Mini-étape 4 faite : `ui-floatlabel` (variants `over` | `on` — `in` volontairement écarté par l'utilisateur), CSS pur (`:focus-within`, `:has(input:not(:placeholder-shown))`, `:autofill`, `placeholder=" "`), `ViewEncapsulation.None` + sélecteurs `.ui-floatlabel`, tokens `formField.floatLabel*`. Mini-étape 5 faite (écrite par Claude) : `ui-field-error` (`[control]`, 1re erreur, affichée si touched OU form soumis via `FormGroupDirective`/`NgForm.ngSubmit`, `UI_ERROR_MESSAGES` + `provideErrorMessages`, `aria-describedby` côté input) ; `uiInputText` aligné sur la même règle. 367 tests ui. Mini-étape 6 (wizard « Participant » + 1er E2E) REPORTÉE : décision de l'utilisateur de finir d'abord tous les composants du DS (étape 4 checkbox/radiobutton/select, étape 5 stepper/toast), puis construire le wizard d'un coup. Étape 4 en cours : `ui-checkbox` mode binary FAIT (CVA + provider `NG_VALUE_ACCESSOR`, `checked`/disabled en signaux + computed, input `invalid` manuel, tokens `components.checkbox`, démo `/components`, `trueValue`/`falseValue` comme Optimus — valeur brute en signal + `checked` computed `=== trueValue`, écrit par Claude à la demande ; 416 tests ui). Mode groupe FAIT (input `value`, tableau immuable, piège : Angular ne rappelle pas writeValue sur les autres cases → lire `injector.get(NgControl)` au clic ; resync de la case native dans `toggle($event)` ; 430 tests ui ; démo ateliers max 2) — étapes 4-6 écrites par Claude à la demande. Invalid automatique de la checkbox : reporté (bonus, non exigé). `ui-radiobutton` FAIT, entièrement écrit par Claude à la demande (« on a plus trop le temps ») : inputs `value`/`name`/`inputId`/`disabled`/`invalid`, `RadioRegistry` (root, compare le contrôle comme le `RadioControlRegistry` d'Angular) pour décocher les autres boutons, tokens `components.radiobutton`, démo billet ; 462 tests ui. À faire relire/expliquer. `ui-select` FAIT, écrit par Claude à la demande (l'utilisateur avait choisi d'écrire le TS puis a demandé « fais le select toi-même ») : `<button role="combobox">`, `options`/`optionLabel`/`optionValue`/`placeholder`/`showClear`/`emptyMessage`/`fluid`, valeur brute en signal + `selectedIndex` computed, overlay `cdkConnectedOverlay`, directive `SelectOption` (`Highlightable`) + `ActiveDescendantKeyManager` (signal `viewChildren`, typeahead), classes `ui-select-filled`/`ui-select-open` lues par `ui-floatlabel` via `:has()` ; peerDep `@angular/cdk` ; 527 tests ui. Piège test : le key manager lit `event.keyCode`. ÉTAPE 4 TERMINÉE. ÉTAPE 5 (composants) TERMINÉE, écrite par Claude à la demande (« finis le design system seul ») : `ui-stepper` (`[(value)]` via `model()`, `linear`, `contentChildren(Step)`, contenu en `<ng-template>` + `ngTemplateOutlet` avec contexte `next`/`prev`/`activate`/`first`/`last`, `aria-current="step"`, panneau `role=region` focus après next/prev, flèches/Home/End entre en-têtes) ; `ui-step` = composant au template vide (lint : pas de directive à sélecteur d'élément) ; `ToastService` (root, `signal` en lecture seule, `add`/`remove`/`clear`/`pause`/`resume`, `life` 3000, `sticky`) + `<ui-toast>` (région `aria-live="polite"` toujours présente, positions, pause survol/focus) posé dans `app.html` ; tokens `components.stepper` / `components.toast` ; 604 tests ui ; lint ui enfin propre (`@angular/common` utilisé). DESIGN SYSTEM COMPLET (8 composants). WIZARD FAIT (branche `wizard`), entièrement écrit par Claude à la demande (« Claude fait tout ») : `models/`, `api/` (`EventsApi` HttpClient + `mockApiInterceptor`, coupé en E2E par `__DSL_NETWORK_API__`), page `/events` (httpResource), routes `/events/:eventId/register/:step` (`registration.routes.ts`), `RegistrationForm` (UN FormGroup des 4 étapes, fourni par la route — l'injecteur de route n'est PAS détruit en quittant le wizard → `start`/`complete` remettent à zéro ; règles dynamiques via valueChanges : carte étudiante, même adresse, TVA inter-étapes ; `isStepValid` attend le validateur async), guard (UrlTree vers 1re étape invalide), coquille avec `ui-stepper` (une `<router-outlet>` par étape), `StepHeading` (focus du titre après navigation), `focusFirstInvalid`, prix en fonction pure (`price.ts`). 50 tests showcase. E2E : `registration.spec.ts` (10 scénarios, Page Object, `page.route()`), Chromium seul ; navigateurs Playwright NON installés → lancer avec `PW_CHANNEL=chrome` ; serveur de dev trop lent pour l'E2E → build + `serve-static` ; sur machine chargée, `--workers=1`. ÉTAPE 6 TERMINÉE (tag `phase-1-done`) : frontières Nx vérifiées (import lib → app refusé par `@nx/enforce-module-boundaries`), build `ui` inspecté (FESM `fesm2022/dsl-ui.mjs`, `types/dsl-ui.d.ts`, `package.json` avec `exports` + peerDeps) ; bonus `unstyled`/`pt` et harness CDK non faits. PHASE 1 TERMINÉE. Prochain : PHASE 2, étape 7 (bac à sable Signal Forms, sans toucher au DS) — vérifier l'API réelle dans `node_modules/@angular/forms/signals`. Critère phase 2 : `git diff phase-1-done -- apps/showcase-e2e` vide. Étape 2 terminée : `ui-button` (severity, variant, size, disabled/loading, icon/iconPos, type, ariaLabel, `[dt]` via `componentTokens`), `ui-message` (severity + role status/alert, variant outlined/simple, size, icon, `[dt]`, palette amber), page `/components` + nav. Majoritairement écrit par Claude à la demande ; 319 tests ui. Commande de génération : `nx g @nx/angular:component … --selector=ui-xxx --export=false` (PAS `--type=none`, ça devient un suffixe).
Phase 1 (1A→1D) terminée et commitée : moteur, `provideDsl`, `DslTheme`, `base.scss`, `getPalette`/`getSurfacePalette` (69 tests),
page `/theme` (sélecteurs primaire/surface, dark mode, grille palettes + tokens via `computed` + `$dt`).
Écrit par Claude à la demande : `$dt`, dark mode, `updatePreset`, `updateSurfacePalette`, tests DslTheme, grille de `/theme`.
L'utilisateur trouve le niveau élevé par moments : découper en petites étapes, une à la fois.
1A faite (commit). 1B faite (moteur `engine.ts`, 29 tests) — écrite par Claude à la demande de l'utilisateur, à lui faire relire/expliquer.
Étape 0 terminée (tag `step-00`) : Nx 24.1.1, Angular 22.2, `ui` + `showcase` + `showcase-e2e`, zoneless, tags + `depConstraints`,
scss par défaut, `libs/ui` vide (`index.ts` + `styles/base.scss`).
Connu : `nx lint ui` signale `@angular/common` inutilisé (dependency-checks) tant qu'aucun composant ne l'importe.
(Mettre à jour cette ligne au fil de l'avancement.)
