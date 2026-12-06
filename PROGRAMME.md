# Programme — Design System Angular 22 + Signal Forms + Signal Store (monorepo Nx)

> Projet éducatif. **C'est toi qui codes.** Claude te guide : explications, indices, review.
> Versions visées : Angular 22.x, `@ngrx/signals` 22.x, Nx latest.

## Les 3 phases en une phrase

1. **Phase 1 — DS « pré-Signal Forms »** : Angular 22 moderne (signaux, `input()`, `output()`, `model()`,
   zoneless), mais les formulaires passent par **`ControlValueAccessor` + Reactive Forms**.
2. **Phase 2 — Migration « post-Signal Forms »** : les contrôles du DS implémentent `FormValueControl` /
   `FormCheckboxControl`, l'app passe à `form()` + schémas.
3. **Phase 3 — Signal Store** (`@ngrx/signals`) pour l'état de l'app.

## Fil rouge : « Event Hub »

Une app où l'on consulte des évènements (conférences, meetups…), on les filtre, on s'y inscrit
via un formulaire multi-étapes, et on gère ses inscriptions. Elle consomme **uniquement** les
composants de `@dsl/ui` — aucun style « maison » dans l'app hors layout.

## Le gros formulaire : inscription à un évènement (wizard en 4 étapes)

C'est **la pièce maîtresse** du projet : il exerce tous les contrôles du DS, il est migré en Signal Forms
en phase 2, son état devient la raison d'être du store en phase 3, et il est **couvert en E2E** du début à la fin.

Une route par étape : `/events/:eventId/register/:step` (`participant`, `ticket`, `billing`, `summary`).

| Étape | Champs | Ce que ça exerce |
|---|---|---|
| 1. Participant | prénom, nom, email, téléphone, entreprise (optionnelle) | validateurs sync, **validateur async** « email déjà inscrit » |
| 2. Billet & options | type de billet (radio : standard / VIP / étudiant), n° carte étudiante, ateliers (checkboxes, 3 max, capacité limitée), régime alimentaire (select), accompagnants (liste dynamique nom + email, 0 à 3) | champ **conditionnel** (requis si étudiant), validateur **de groupe** (max 3 ateliers), **tableau dynamique** (`FormArray` → `applyEach`) |
| 3. Facturation | « même adresse que le participant » (checkbox), adresse, code postal, ville, pays, n° TVA (si entreprise renseignée) | champs **désactivés** conditionnellement, validation **inter-étapes** (dépend de l'étape 1) |
| 4. Récapitulatif | récap lecture seule + **prix total calculé**, case CGU, bouton « Confirmer » | état dérivé, soumission async, erreur serveur, dialog de confirmation + toast |

Règles métier :
- « Suivant » est bloqué tant que l'étape est invalide (et affiche les erreurs) ; « Précédent » conserve la saisie.
- On ne peut pas atteindre une étape par l'URL si les précédentes ne sont pas valides (guard).
- Prix = billet + ateliers payants + accompagnants ; étudiant = -50 %.

## Stratégie E2E (Playwright, `apps/showcase-e2e`)

Le wizard a sa suite E2E `apps/showcase-e2e/src/registration.spec.ts`. Principe clé :
**l'E2E teste le comportement, pas l'implémentation** → la même suite doit rester verte
de la phase 1 à la phase 3, alors que tout le code du formulaire change en dessous. C'est ton filet de sécurité.

- Sélecteurs **accessibles uniquement** : `getByRole`, `getByLabel`, `getByText` — pas de `data-testid`, pas de classes CSS.
  Si un test n'arrive pas à trouver un champ par son label, c'est un **bug d'accessibilité du DS**.
- API mockée côté navigateur avec `page.route()` (ex. forcer « email déjà inscrit » ou une erreur 500 à la soumission).
- Un Page Object `RegistrationPage` (`fillParticipant()`, `next()`, `back()`…) pour garder les specs lisibles.

## Architecture cible

```
design-system-lab/
├── apps/
│   ├── showcase/                 # l'app Event Hub + pages de démo du DS
│   │   └── src/app/
│   │       ├── models/           # interfaces métier (Event, Participant…)
│   │       ├── api/              # API mock
│   │       ├── store/            # Signal Stores (phase 3)
│   │       └── pages/            # liste, wizard d'inscription, démos DS
│   └── showcase-e2e/             # tests Playwright
└── libs/
    └── ui/                       # @dsl/ui — le design system (publishable)
        └── src/
            ├── styles/           # tokens SCSS + CSS custom properties
            └── lib/              # button/  input/  checkbox/  ...
```

Seul le design system est une lib : tout le code métier (modèles, API, store, pages) vit dans l'app.

Règles de dépendances (tags Nx, vérifiées par le lint) :

| Projet | Tags | Peut dépendre de |
|---|---|---|
| `ui` | `scope:shared`, `type:ui` | `scope:shared` + `type:ui` uniquement (en pratique : rien, sauf `@angular/*`, `@angular/cdk`) |
| `showcase` | `scope:event-hub`, `type:app` | tout |
| `showcase-e2e` | `scope:event-hub`, `type:e2e` | rien |

## Règles de code (tout le projet)

- Composants **standalone**, `ChangeDetectionStrategy.OnPush`, app **zoneless**.
- `input()` / `input.required()` / `output()` / `model()` — **jamais** `@Input` / `@Output` / `EventEmitter`.
- `viewChild()` / `contentChild()` / `contentChildren()` — jamais les décorateurs.
- `host: { ... }` dans la métadonnée — jamais `@HostBinding` / `@HostListener`.
- `inject()` — pas d'injection par constructeur.
- Control flow `@if` / `@for` / `@switch`.
- État dérivé = `computed()` ; `effect()` seulement pour synchroniser avec l'extérieur (DOM, storage…).

## Méthode de travail (à chaque étape)

1. Lis l'étape : **Objectif → Concepts → À faire → Critères de validation**.
2. Code. Bloqué ? Demande un **indice** à Claude (niveau 1 = piste, 2 = API à utiliser, 3 = pseudo-code).
3. Vérifie : `npx nx run-many -t lint test build`.
4. Demande une **review** à Claude.
5. Commit + tag : `git tag step-XX`.

---

# Étape 0 — Mise en place du monorepo

**Objectif** : un workspace Nx avec une lib publiable `@dsl/ui` et une app `showcase` qui l'importe.

**À faire**
```bash
npx create-nx-workspace@latest design-system-lab --preset=apps --packageManager=npm --nxCloud=skip
cd design-system-lab
npx nx add @nx/angular
npx nx g @nx/angular:library libs/ui --prefix=ui --publishable --importPath=@dsl/ui
npx nx g @nx/angular:application apps/showcase --style=scss --routing --ssr=false
npm i @angular/cdk
```
(Tests unitaires : Vitest. E2E : Playwright ou none. Bundler : esbuild. Ajoute `--dry-run` pour prévisualiser.)

Puis :
- Ajoute les **tags** du tableau ci-dessus dans les `project.json`.
- Configure la règle `@nx/enforce-module-boundaries` dans `eslint.config.mjs` selon le tableau.
- Vérifie que l'app est **zoneless** (`provideZonelessChangeDetection()` dans `app.config.ts`, pas de `zone.js`
  dans les polyfills) — corrige si le générateur Nx a mis Zone.js.
- Supprime le composant d'exemple de la lib, garde un `index.ts` (API publique) propre.
- Copie `PROGRAMME.md` et `CLAUDE.md` à la racine.

**Critères de validation**
- `npx nx graph` montre `showcase` et `ui`.
- `npx nx build ui` produit un package dans `dist/libs/ui`.
- Comprendre : lib *buildable* / *publishable* / simple ; rôle des `paths` de `tsconfig.base.json`.

---

# PHASE 1 — Design system « pré-Signal Forms »

> Composants 100 % signaux, mais intégration formulaire via `ControlValueAccessor` + Reactive Forms.
> Pourquoi ? Pour maîtriser le contrat CVA (encore omniprésent en entreprise) et **ressentir**
> ce que Signal Forms simplifie lors de la migration.

## Étape 1 — Design tokens & thème

**Objectif** : une source unique de vérité pour le style.

**Concepts** : tokens primitifs vs sémantiques, CSS custom properties, `@use`/`@forward` SCSS,
styles exposés par une lib publiable (`ng-package.json` → `assets`).

**À faire**
- Tokens **primitifs** (palette `--dsl-blue-500`, échelle d'espacement 4px, tailles de police, rayons, ombres).
- Tokens **sémantiques** qui pointent vers les primitifs (`--dsl-color-primary`, `--dsl-color-surface`,
  `--dsl-color-text`, `--dsl-color-danger`, `--dsl-space-md`…).
- Thème sombre : redéfinir les sémantiques sous `[data-theme="dark"]` (et `prefers-color-scheme`).
- `libs/ui/src/styles/index.scss` importé dans `apps/showcase` via `project.json > styles`.
- Un `ThemeService` dans la lib : `theme = signal<'light' | 'dark'>()`, un `effect()` qui pose
  `data-theme` sur `<html>` et persiste en `localStorage` (bon cas d'usage légitime d'`effect`).
- Page `/tokens` dans showcase : toutes les couleurs/espacements + toggle de thème.

**Critères** : aucun composant futur n'utilise de valeur en dur — seulement des tokens sémantiques.

## Étape 2 — Composants de base : `ui-button`, `ui-icon`, `ui-badge`, `ui-card`

**Concepts** : sélecteur attribut (`button[ui-button]`) vs élément, `input()` avec `transform`
(`booleanAttribute`), `computed()` pour les classes, `host: { '[class]': ..., '[attr.aria-busy]': ... }`,
`ViewEncapsulation`, `:host`, content projection (`ng-content` + `select`).

**À faire**
- `button[ui-button], a[ui-button]` : `variant = input<'primary' | 'secondary' | 'ghost' | 'danger'>('primary')`,
  `size` `sm | md | lg`, `loading` (spinner + `aria-busy`), slot d'icône.
- `ui-icon` : icônes SVG via un `IconRegistry` (`providedIn: 'root'`).
- `ui-badge` (variantes de couleur), `ui-card` (slots header / content / footer).
- Page de démo dans showcase pour chaque composant ; export dans `libs/ui/src/index.ts`.

**Critères** : `import { Button } from '@dsl/ui'` fonctionne dans l'app ; tests Vitest qui changent les inputs
via `fixture.componentRef.setInput()` ; le bouton reste un vrai `<button>`.

**Piège** : pourquoi un sélecteur attribut sur `button` est-il meilleur qu'un `<ui-button>` qui wrappe un `<button>` ?

## Étape 3 — Contrôles de formulaire avec `ControlValueAccessor`

**Concepts** : `ControlValueAccessor` (`writeValue`, `registerOnChange`, `registerOnTouched`, `setDisabledState`),
`NG_VALUE_ACCESSOR` + `forwardRef`. État interne en **signaux** : `writeValue` fait un `value.set(...)`,
donc pas besoin de `markForCheck()` en zoneless. Différence entre `disabled` input et `setDisabledState`.

**À faire** : `ui-input` (text/email/password/number), `ui-textarea`, `ui-checkbox`, `ui-radio-group` + `ui-radio`
(le groupe partage son état aux enfants via un `InjectionToken` ou `inject(RadioGroup)`), `ui-select`
(natif d'abord, custom avec CDK Listbox en bonus).

**Critères** : chaque contrôle marche avec `formControlName`, `[formControl]` **et** `ngModel` ;
`control.disable()` grise le composant ; `touched` passe à `true` au blur.

**Piège** : peut-on utiliser `model()` pour la valeur d'un contrôle CVA ? Qu'est-ce qui se passerait si
on liait à la fois `[(value)]` et `formControlName` ?

## Étape 4 — `ui-form-field` : label, aide, erreurs

**Concepts** : `contentChild()` pour récupérer le contrôle projeté, `inject(NgControl, { self: true, optional: true })`
dans le contrôle (et pourquoi ça crée une dépendance circulaire avec `NG_VALUE_ACCESSOR` →
`ngControl.valueAccessor = this`), les états du `FormControl` (`statusChanges`, `events`) convertis en signaux
avec `toSignal()`, ids générés pour `aria-describedby` / `aria-invalid`.

**À faire**
- `ui-form-field` avec `<ui-label>`, `<ui-hint>`, `<ui-error>` projetés.
- Erreurs affichées seulement si `touched || submitted`.
- Mapping centralisé `erreur → message` (token d'injection `UI_ERROR_MESSAGES`).

**Critères** : un lecteur d'écran annonce le label, l'aide et l'erreur. Étape 1 « Participant » du wizard
(Reactive Forms, `FormGroup` typé, validateurs sync + validateur async « email déjà inscrit »).

**E2E (premier test)** : lance `npx nx e2e showcase-e2e` une fois pour voir l'outillage, puis écris le premier
scénario : « l'étape Participant affiche les erreurs et bloque Suivant tant qu'elle est invalide ».
Le trouver par `getByLabel('Email')` doit marcher — sinon, corrige le DS.

**Piège** : `FormControl` n'est pas réactif au sens signal — combien de « ponts » `toSignal()` as-tu dû écrire ?
Note-le, ça reviendra en phase 2.

## Étape 5 — Overlays avec le CDK : `dialog`, `tooltip`, `toast` ; puis `tabs`

**Concepts** : `@angular/cdk/overlay`, `Portal`, `FocusTrap`, `A11yModule`, `ComponentRef.setInput()`,
`contentChildren()` (signal, plus de `QueryList.changes`), `TemplateRef`, `ngTemplateOutlet`.

**À faire**
- `UiDialogService.open(Component | TemplateRef, config)` → `UiDialogRef` avec `afterClosed()`.
- Directive `[uiTooltip]` (position, délai, `aria-describedby`).
- `UiToastService` : pile de toasts en `signal<Toast[]>`, auto-dismiss.
- `ui-tabs` / `ui-tab` (`selectedIndex = model(0)`, navigation clavier flèches, `role="tablist"`).
- `ui-stepper` : indicateur d'étapes du wizard (étape courante `aria-current="step"`, étapes complétées / en erreur).

**Critères** : `Esc` ferme le dialog, focus piégé puis restauré ; tabs pilotables 100 % au clavier.

**Puis : terminer le wizard** (étapes 2, 3, 4 du formulaire) en Reactive Forms : `FormArray` pour les accompagnants,
validateur de groupe sur les ateliers, champs conditionnels, guard de route, dialog de confirmation + toast.

## Étape 6 — Qualité & checkpoint « pré-Signal Forms »

- Tests sur tous les composants (Vitest + `TestBed`, harness CDK en bonus).
- `npx nx lint` respecte les frontières (essaie d'importer l'app depuis la lib : le lint doit hurler).
- `npx nx build ui` → inspecte `dist/libs/ui` (FESM, `.d.ts`, `package.json`).
- Event Hub v1 : liste d'évènements, filtre, wizard d'inscription complet, dialog de confirmation, toast.
- **Suite E2E du wizard complète** (`registration.spec.ts`), au minimum :
  1. parcours nominal des 4 étapes jusqu'au toast de confirmation, prix total vérifié ;
  2. « Suivant » bloqué + erreurs visibles sur une étape invalide ;
  3. email déjà inscrit (réponse mockée via `page.route()`) → erreur async affichée ;
  4. billet étudiant → le n° de carte devient requis ; autre billet → il disparaît ;
  5. ajout / suppression d'accompagnants, 4e atelier refusé ;
  6. « même adresse » coché → champs d'adresse désactivés ;
  7. « Précédent » conserve la saisie ;
  8. accès direct à `/register/summary` sans étapes valides → redirigé ;
  9. erreur 500 à la soumission → message d'erreur, saisie conservée ;
  10. parcours complet **au clavier uniquement**.
- **`git tag phase-1-done`** — on s'en servira pour comparer.

---

# PHASE 2 — Migration « post-Signal Forms »

> Règle : migrer **contrôle par contrôle**, tests verts à chaque commit.

## Étape 7 — Découvrir Signal Forms (dans l'app, sans toucher au DS)

**Concepts** : `form(model, schema)`, le modèle est un `signal()` (source de vérité unique), l'arbre de champs
(`f.email().value()`, `.valid()`, `.errors()`, `.touched()`), la directive qui lie un champ à un contrôle
(`[formField]` — vérifie le nom exact dans `@angular/forms/signals` de ta version), validateurs de schéma
(`required`, `email`, `minLength`, `pattern`, `validate`, `validateAsync`), `disabled` / `hidden` / `readonly`
conditionnels, `applyEach`, `submit()`.

**À faire** : sur une page de bac à sable, reproduire le formulaire d'inscription avec des `<input>` natifs.

**Critères** : tu sais expliquer la différence de modèle mental « le form possède l'état » (Reactive Forms)
vs « le form décore ton signal » (Signal Forms).

## Étape 8 — Migrer les contrôles du DS

**Concepts** : **`FormValueControl<T>`** (`value = model<T>()`) et **`FormCheckboxControl`**
(`checked = model<boolean>()`), inputs optionnels lus automatiquement par le framework
(`errors`, `disabled`, `touched`, `required`, `invalid`, `name`…).

**À faire**
1. `ui-input`, `ui-textarea`, `ui-select`, `ui-radio-group` → `FormValueControl` ; `ui-checkbox` → `FormCheckboxControl`.
2. **Décision d'archi** : garder aussi le `ControlValueAccessor` (compat Reactive Forms pour d'autres consommateurs)
   ou casser la compat ? Argumente dans `NOTES.md`. Si tu gardes les deux, comment éviter la double source de vérité ?
3. `ui-form-field` lit l'état du champ (erreurs, touched) depuis les signaux plutôt que `NgControl` + `toSignal()`.

**Critères** : `git diff phase-1-done -- libs/ui/src/lib/input` montre clairement ce qui a disparu
(`NG_VALUE_ACCESSOR`, callbacks, ponts `toSignal`).

## Étape 9 — Migrer les formulaires de l'app

**À faire** : réécrire l'inscription multi-étapes en Signal Forms (un schéma réutilisable par étape,
composé avec `apply`), validation async « email déjà inscrit », soumission avec `submit()` et erreurs serveur.

**Critères** : plus aucun `FormGroup` / `FormControl` dans l'app. **La suite E2E passe sans modifier
une seule ligne des specs** — si tu dois la toucher, demande-toi si c'est une régression de comportement.

## Étape 10 — Checkpoint « post-Signal Forms »

- `npx nx e2e showcase-e2e` vert, specs identiques à `phase-1-done` (`git diff phase-1-done -- apps/showcase-e2e` vide).
- `NOTES.md` : 5 choses que Signal Forms a simplifiées, 3 choses devenues moins évidentes.
- **`git tag phase-2-done`**

---

# PHASE 3 — Signal Store (`@ngrx/signals`)

```bash
npm i @ngrx/signals
```

Les stores vivent dans l'app : `apps/showcase/src/app/store/`.

## Étape 11 — Premier store

**Concepts** : `signalStore`, `withState`, `withComputed`, `withMethods`, `patchState`,
`{ providedIn: 'root' }` vs store fourni au niveau d'un composant, immutabilité.

**À faire** : `EventsStore` — état `{ events, filter: { query, category }, isLoading, error }`,
`filteredEvents` calculé, méthodes `setQuery`, `setCategory`. Un `EventsApi` mock (données en dur + `delay`).

**Critères** : la page liste n'a plus d'état local, elle lit le store ; tests du store sans composant.

## Étape 12 — Async, entités, hooks

**Concepts** : `rxMethod` (`@ngrx/signals/rxjs-interop`) avec `switchMap`/`debounceTime`, `signalMethod`,
`withEntities` (`@ngrx/signals/entities` : `setAllEntities`, `updateEntity`, `entityMap`, `ids`),
`withHooks` (`onInit` / `onDestroy`), `withProps`, `withLinkedState`.

**À faire**
- Recherche debounced via `rxMethod` déclenchée par le signal `filter`.
- `RegistrationsStore` en entités : inscrire / annuler avec **mise à jour optimiste** + rollback + toast d'erreur.
- Chargement initial dans `withHooks.onInit`.

## Étape 13 — Features réutilisables, store ↔ Signal Forms, tests

**Concepts** : `signalStoreFeature`, `type<...>()` pour contraindre les entrées d'une feature,
tests avec `TestBed` + mock de l'API.

**À faire**
- `withRequestStatus()` : feature générique `isPending / isFulfilled / error` + helpers `setPending()` etc.
- `withLocalStorage(key)` : persister le filtre.
- Brancher le formulaire de filtre (Signal Forms) sur le store : qui est la source de vérité ?
  `linkedSignal` local puis `patchState` au submit, ou liaison directe ? Argumente.

## Étape 13 bis — `RegistrationWizardStore` : le store au service du gros formulaire

C'est ici que le store prend tout son sens : l'état du wizard doit **survivre aux changements de route**
(une route par étape), être **partagé** entre les 4 pages, le stepper, le guard et le récap, et être **repris après un rechargement**.

**À faire** (dans `apps/showcase/src/app/store/`)
- État : `{ eventId, currentStep, draft: { participant, ticket, billing }, completedSteps, submitStatus }`.
- Computed : `canAccess(step)`, `totalPrice`, `isComplete`, `summary`.
- Méthodes : `saveStep(step, value)`, `goTo(step)`, `reset()`, `submit()` (via `withRequestStatus()`).
- `rxMethod` pour charger les ateliers et leurs **places restantes** à l'entrée de l'étape 2.
- `withLocalStorage('registration-draft')` pour la reprise du brouillon.
- Le guard de route lit `canAccess(step)` ; le `ui-stepper` lit `completedSteps` / `currentStep`.
- **Décision d'archi** : le form Signal Forms de chaque étape est-il initialisé depuis le store (`linkedSignal`)
  et sauvegardé au « Suivant », ou lié en direct au store ? Argumente.

**E2E** : les 10 scénarios restent verts **sans modification**, et tu en ajoutes deux :
11. remplir les étapes 1–2, recharger la page → la saisie est reprise à l'étape 2 ;
12. un atelier complet (places = 0 via `page.route()`) n'est pas sélectionnable.

**Bonus** : plugin Events (`@ngrx/signals/events`) pour un flux type Redux ; Storybook (`@nx/storybook`) pour le DS ;
publier `@dsl/ui` en local avec Verdaccio et le consommer depuis un autre projet.

## Étape 14 — Final

- `npx nx run-many -t lint test build e2e` vert ; `npx nx graph` : les frontières tiennent.
- **`git tag phase-3-done`** + rétro dans `NOTES.md`.
