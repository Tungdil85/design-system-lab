# Programme — Design System Angular 22 + Signal Forms + Signal Store (monorepo Nx)

> Projet éducatif. **C'est toi qui codes.** Claude te guide : explications, indices, review.
> Versions visées : Angular 22.x, `@ngrx/signals` 22.x, Nx latest.

## Les 3 phases en une phrase

1. **Phase 1 — DS « pré-Signal Forms »** : Angular 22 moderne (signaux, `input()`, `output()`, `model()`,
   zoneless), mais les formulaires passent par **`ControlValueAccessor` + Reactive Forms**.
2. **Phase 2 — « post-Signal Forms »** : une 2ᵉ lib `@dsl/ui-signals` dont les contrôles implémentent `FormValueControl` /
   `FormCheckboxControl`, et un 2ᵉ wizard en `form()` + schémas — **à côté** de la version Reactive Forms, pour comparer.
3. **Phase 3 — Signal Store** (`@ngrx/signals`), version courte : un `EventsStore` pour la liste des évènements.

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
| 4. Récapitulatif | récap lecture seule + **prix total calculé**, case CGU, bouton « Confirmer » | état dérivé, soumission async, erreur serveur, toast de confirmation |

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
            ├── styles/           # base.scss (reset, typo) dans @layer dsl
            └── lib/
                ├── theme/        # types, moteur preset → CSS, provideDsl, DslTheme, presets/lumen.ts
                └── button/  inputtext/  checkbox/  select/ ...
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

# PHASE 1 — Design system « pré-Signal Forms », inspiré d'Optimus UI

> Composants 100 % signaux, mais intégration formulaire via `ControlValueAccessor` + Reactive Forms.
> Pourquoi ? Pour maîtriser le contrat CVA (encore omniprésent en entreprise) et **ressentir**
> ce que Signal Forms simplifie lors de la migration.

## Modèle : Optimus UI (fork MIT de PrimeNG v21)

On **re-code nous-mêmes** l'architecture d'[Optimus UI](https://optimus.openng.org/theming/styled) —
on reproduit ses **décisions de design** (modèle de tokens, presets, API des composants), pas son code.
Garde la doc ouverte à côté : pour chaque brique, regarde comment Optimus l'expose, puis implémente ta version.

| Optimus UI | Chez nous (`@dsl/ui`) |
|---|---|
| `provideOptimus({ theme: { preset, options } })` | `provideDsl({ theme: { preset, options } })` |
| preset `Aura` (+ Lara, Nora, Material) | preset **`Lumen`** (le nôtre) + un 2ᵉ preset en bonus |
| `definePreset`, `usePreset`, `updatePreset`, `updatePrimaryPalette`, `updateSurfacePalette`, `$dt`, `palette` | mêmes noms, ré-implémentés |
| préfixe CSS `--p-` | préfixe **`--dsl-`** |
| 80+ composants | **8 composants** seulement (voir « Périmètre du DS ») |
| `[dt]` (tokens scopés), `[pt]` (pass-through), `unstyled` | `[dt]` en étape 2 ; `pt` / `unstyled` en bonus |

## Étape 1 — Le moteur de thème : tokens en 3 niveaux

**Objectif** : une source unique de vérité pour le style, **écrite en TypeScript** et transformée en CSS variables
par un petit moteur — exactement comme le « styled mode » d'Optimus.

### Le modèle de tokens (à comprendre avant de coder)

```
primitive  →  semantic  →  component
blue.500      primary.color  button.primary.background
(valeur brute)  (intention)     (usage dans UN composant)
```

- **Primitifs** : palettes `50 … 950` (`emerald`, `blue`, `slate`, `zinc`, `red`, `orange`, `green`, `sky`…),
  plus `borderRadius` (`none, xs, sm, md, lg, xl`). Aucune intention : `blue.500` n'est « que » du bleu.
- **Sémantiques** : l'intention. `primary.50…950` + `primary.color`, `primary.contrastColor`, `primary.hoverColor`,
  `primary.activeColor` ; `surface.0…950` ; `focusRing.{width, style, color, offset}` ;
  `formField.{background, borderColor, hoverBorderColor, focusBorderColor, invalidBorderColor, color, placeholderColor, paddingX, paddingY, borderRadius}` ;
  `highlight.{background, color}` ; `content.{background, borderColor, color}` ; `text.{color, mutedColor}` ;
  `transitionDuration`. Les couleurs dépendantes du thème vont dans `colorScheme: { light: {...}, dark: {...} }`.
- **Composants** : `components.button.primary.background = '{primary.color}'`. À n'utiliser que pour un composant précis.
- **Références** : une valeur `'{blue.500}'` pointe vers un autre token → devient `var(--dsl-blue-500)`.

🤔 Pourquoi 3 niveaux plutôt que des composants qui lisent directement `blue.500` ?
Indice : que faut-il modifier pour passer d'une marque bleue à une marque verte ? Et pour le dark mode ?

### 1A — Les types et le preset `Lumen`

**À faire** (dans `libs/ui/src/lib/theme/`)
- `types.ts` : le type `Preset` (`primitive`, `semantic` avec `colorScheme.light/dark`, `components`) et `ThemeOptions`
  (`prefix`, `darkModeSelector: 'system' | string | false`, `cssLayer: false | { name, order }`).
- `presets/lumen.ts` : ton preset complet. Choisis ta couleur de marque et ta surface ; pioche les palettes 50→950
  dans une palette existante (Tailwind, Radix…) plutôt que de les inventer.

### 1B — Le moteur : preset → CSS (fonctions pures, en TDD)

C'est le cœur de l'étape, et le terrain parfait pour le **TDD avec Vitest** : écris les tests d'abord.

- `toCssVarName('primary.hoverColor', 'dsl')` → `--dsl-primary-hover-color` (kebab-case, chemins aplatis).
- `resolveValue('{blue.500}', 'dsl')` → `var(--dsl-blue-500)` ; une valeur brute reste telle quelle.
- `flatten(tokens)` → liste `[path, value]` à partir de l'objet imbriqué (récursif ; attention aux clés réservées
  `colorScheme`, `light`, `dark`).
- `toCss(preset, options)` → la feuille de style complète :
  - `:root { ...primitifs, ...sémantiques, ...composants, ...colorScheme.light }`
  - bloc dark : `darkModeSelector: 'system'` → `@media (prefers-color-scheme: dark) { :root {...} }` ;
    `'.dsl-dark'` → `:root.dsl-dark {...}` ; `false` → pas de bloc dark ;
  - si `cssLayer` : tout est enveloppé dans `@layer <name> { ... }`.
- `definePreset(base, overrides)` → fusion profonde (deep merge) **immuable** de deux presets.

🤔 Pourquoi Optimus propose-t-il une option `cssLayer` ? Que se passe-t-il, sans layer, quand l'app veut surcharger
un style du DS avec un sélecteur moins spécifique ?

### 1C — `provideDsl()` et le service de thème

**Concepts** : `makeEnvironmentProviders`, `provideAppInitializer` (ou `provideEnvironmentInitializer`),
`InjectionToken` pour la config, `inject(DOCUMENT)`, `signal`, `computed`, `effect`.

**À faire**
- `provideDsl({ theme: { preset: Lumen, options: { prefix: 'dsl', darkModeSelector: '.dsl-dark', cssLayer: { name: 'dsl', order: 'dsl, app' } } } })`.
- Service `DslTheme` (`providedIn: 'root'`) :
  - `preset` en **signal** ; un `computed` qui produit le CSS via `toCss` ;
  - un **`effect()`** qui écrit ce CSS dans un `<style id="dsl-theme">` du `<head>` (sync avec le DOM : usage légitime) ;
  - `usePreset(preset)`, `updatePreset(partial)`, `updatePrimaryPalette(palette)`, `updateSurfacePalette(palette)` ;
  - `$dt('primary.color')` → `{ name, variable, value }` ;
  - `isDark` en signal + `toggleDarkMode()` qui pose/retire la classe sur `<html>` et persiste en `localStorage`
    (sans choix enregistré : suivre `prefers-color-scheme`).
- `libs/ui/src/styles/base.scss` : reset minimal + typo de base, dans `@layer dsl`. Branché via `project.json > styles`
  de l'app, et embarqué dans le package via `ng-package.json > assets`.

### 1D — La page `/theme` dans showcase

```bash
npx nx g @nx/angular:component apps/showcase/src/app/pages/theme/theme --style=scss
```

Un mini « theme designer » (route lazy) :
- grille des palettes primitives, des tokens sémantiques (light **et** dark) avec leur `$dt(...).variable` ;
- sélecteur de couleur primaire (emerald, blue, violet…) → `updatePrimaryPalette()` en live ;
- sélecteur de surface (slate, zinc, stone…) → `updateSurfacePalette()` ;
- toggle dark mode.

**Critères de validation**
- Tests Vitest verts sur `toCssVarName`, `resolveValue`, `flatten`, `toCss`, `definePreset`.
- Changer la couleur primaire dans `/theme` recolore tout **sans rechargement**, en light comme en dark.
- Le dark mode survit au rechargement ; sans choix, l'app suit l'OS.
- Dans les DevTools : un seul `<style id="dsl-theme">`, des variables `--dsl-*`, et `@layer dsl`.
- Aucune valeur en dur dans les composants à venir : uniquement `var(--dsl-...)`.

**Bonus** : `palette('#10b981')` qui génère les nuances 50→950 à partir d'une couleur (`color-mix()` en CSS
ou interpolation HSL/OKLCH en TS) ; un 2ᵉ preset (`definePreset(Lumen, {...})`) et un `usePreset()` dans `/theme`.

## Périmètre du DS : 8 composants, pas plus

On ne refait **pas** toute la librairie Optimus : seulement ce qu'il faut pour construire le wizard d'inscription.
Le formulaire sera fait **avec ce qu'on a codé**, rien d'autre.

| Composant | Équivalent Optimus | Sert à… dans le wizard | Étape |
|---|---|---|---|
| `ui-button` | `p-button` | Suivant / Précédent / Ajouter un accompagnant / Confirmer | 2 |
| `ui-message` | `p-message` | erreurs sous les champs, erreur serveur | 2 |
| `uiInputText` (directive) | `pInputText` | nom, email, téléphone, adresse… | 3 |
| `ui-floatlabel` ⭐ | `p-floatlabel` | **tous** les champs du formulaire | 3 |
| `ui-checkbox` | `p-checkbox` | ateliers, « même adresse », CGU | 4 |
| `ui-radiobutton` | `p-radiobutton` | type de billet | 4 |
| `ui-select` | `p-select` | régime alimentaire, pays | 4 |
| `ui-stepper` + `ui-toast` | `p-stepper`, `p-toast` | progression du wizard, confirmation finale | 5 |

## Étape 2 — `ui-button` et `ui-message`

**Concepts** : **tokens de composant** (chaque composant déclare les siens dans le preset et les consomme en
`var(--dsl-button-…)`), `input()` avec `transform` (`booleanAttribute`), `computed()` pour les classes,
`host: { '[class]': ..., '[style]': ... }`, `ViewEncapsulation`, `:host`, content projection.

**À faire** — API calquée sur Optimus (garde leur page de chaque composant ouverte) :
- `ui-button` : `label`, `icon`, `iconPos`, `severity` (`primary | secondary | success | danger`), `variant` (`outlined | text`),
  `size` (`small | large`), `loading`, `disabled`, `type` (`button | submit`).
- `ui-message` : `severity` (`info | success | warn | error`), `variant` (`outlined | simple`), `size`, contenu projeté.
- **`[dt]`** sur `ui-button` : `<ui-button [dt]="{ primary: { background: '{amber.500}' } }">` surcharge les
  tokens **pour cette instance seulement** (indice : CSS variables posées sur l'hôte via un `computed`).
- Icônes : quelques SVG inline (flèches, plus, croix, check, spinner) — pas de lib d'icônes complète.
- Page de démo `/components` dans showcase ; export dans `libs/ui/src/index.ts`.

**Critères** : `import { Button } from '@dsl/ui'` fonctionne ; tests Vitest via `fixture.componentRef.setInput()` ;
le `<button>` interne reste accessible (focus visible via `focusRing`) ; changer `primary` dans `/theme` recolore les boutons.

**Piège** : `ui-button` enveloppe un `<button>` natif. Comment fais-tu passer `type="submit"`, `aria-label` ou
`disabled` jusqu'à lui ? Optimus propose aussi une directive `pButton` sur un `<button>` natif : quel problème résout-elle ?

## Étape 3 — ⭐ `uiInputText` + `ui-floatlabel` (et l'affichage des erreurs)

**Concepts** : directive d'attribut sur un élément natif, `inject(NgControl, { optional: true, self: true })`
pour lire l'état du contrôle, `toSignal()` sur `statusChanges` / `events`, CSS `:has()`, `:focus-within`,
`:placeholder-shown`, ids et `aria-invalid` / `aria-describedby`.

**À faire**
- Directive `input[uiInputText]` : styles via tokens `formField.*`, inputs `size`, `fluid`, `invalid`.
  Bonus : si un `NgControl` est présent, passer **automatiquement** en `invalid` quand le contrôle est `invalid && touched`.
  Pas de `ControlValueAccessor` ici : pourquoi ? (indice : `DefaultValueAccessor` d'Angular gère déjà un `<input>` natif).
- **`ui-floatlabel`** — le cœur de l'étape. Comme Optimus :
  ```html
  <ui-floatlabel variant="on">
    <input uiInputText id="email" formControlName="email" />
    <label for="email">Email</label>
  </ui-floatlabel>
  ```
  - 3 variantes : `over` (label au-dessus une fois rempli), `in` (label dans le champ), `on` (label sur la bordure) ;
  - le label flotte si le champ a le **focus** ou est **rempli** — en **CSS pur** autant que possible
    (`:focus-within`, `:has(input:not(:placeholder-shown))`) ; transitions via `transitionDuration` ;
  - couleurs : label en `formField.floatLabelColor`, `floatLabelFocusColor`, `floatLabelInvalidColor` (tokens à ajouter au preset).
- **Notre ajout** : `ui-field-error` (`[control]` ou via `NgControl`), qui affiche le 1er message d'erreur dans un
  `ui-message variant="simple" severity="error"` seulement si `touched || submitted`, avec un mapping
  `erreur → message` fourni par un token `UI_ERROR_MESSAGES`.

**Critères** : les 3 variantes fonctionnent avec et sans valeur initiale, en light et en dark ;
le label reste cliquable et relié (`for`/`id`) ; un lecteur d'écran annonce label et erreur.
**Wizard — étape « Participant »** (Reactive Forms, `FormGroup` typé, validateurs sync + async « email déjà inscrit »),
entièrement en `ui-floatlabel` + `uiInputText` + `ui-field-error` + `ui-button`.

**E2E (premier test)** : lance `npx nx e2e showcase-e2e` une fois pour voir l'outillage, puis écris le premier
scénario : « l'étape Participant affiche les erreurs et bloque Suivant tant qu'elle est invalide ».
`getByLabel('Email')` doit trouver le champ — sinon, le floatlabel est mal relié.

**Piège** : un champ pré-rempli par le navigateur (autofill) ou par `patchValue()` : ton label flotte-t-il ?
Et pourquoi `placeholder=" "` (un espace) est-il une astuce classique pour `:placeholder-shown` ?

## Étape 4 — Contrôles CVA : `ui-checkbox`, `ui-radiobutton`, `ui-select`

**Concepts** : `ControlValueAccessor` (`writeValue`, `registerOnChange`, `registerOnTouched`, `setDisabledState`),
`NG_VALUE_ACCESSOR` + `forwardRef`. État interne en **signaux** : `writeValue` fait un `value.set(...)`,
donc pas besoin de `markForCheck()` en zoneless. Pour `ui-select` : `@angular/cdk/overlay` + `@angular/cdk/a11y`
(`ActiveDescendantKeyManager`), `role="combobox"` / `listbox` / `option`.

**À faire** — calqués sur Optimus :
- `ui-checkbox` : `binary` (booléen) **ou** `value` (case dans un groupe → tableau de valeurs), `inputId`, `invalid`.
- `ui-radiobutton` : `value`, `name`, `inputId`.
- `ui-select` : `options`, `optionLabel`, `optionValue`, `placeholder`, `showClear`, `invalid` ; liste en overlay CDK,
  navigation clavier (flèches, Entrée, Échap, saisie de lettres).
- **`ui-select` doit marcher dans `ui-floatlabel`** : le label doit flotter quand une option est choisie.
  `:placeholder-shown` ne marche plus ici (pas d'`<input>`) : comment l'informer ? (indice : Optimus pose des classes
  d'état « filled » / « focus » sur l'hôte du contrôle).

**Critères** : chaque contrôle marche avec `formControlName`, `[formControl]` **et** `ngModel` ;
`control.disable()` grise le composant ; `touched` passe à `true` au blur ; `ui-select` pilotable au clavier.
**Wizard — étapes « Billet & options » et « Facturation »** (radio billet, checkboxes ateliers + validateur de groupe,
select régime / pays, `FormArray` d'accompagnants, champs conditionnels).

**Piège** : peut-on utiliser `model()` pour la valeur d'un contrôle CVA ? Qu'est-ce qui se passerait si
on liait à la fois `[(value)]` et `formControlName` ? Et : combien de « ponts » `toSignal()` as-tu écrits depuis l'étape 3 ?
Note-le, ça reviendra en phase 2.

## Étape 5 — `ui-stepper` + `ui-toast`, et fin du wizard

**Concepts** : `contentChildren()` (signal), `model()`, `TemplateRef` / `ngTemplateOutlet`, service à état en signaux,
`aria-live` pour les annonces.

**À faire**
- `ui-stepper` (version simplifiée d'Optimus) : `[(value)]` = étape courante ; `ui-step` (`value`, `label`, `completed`, `invalid`) ;
  `aria-current="step"`, étapes cliquables seulement si accessibles.
- `ui-toast` + `ToastService` : `add({ severity, summary, detail, life })`, pile en `signal<Toast[]>`, auto-dismiss,
  région `aria-live="polite"`, position `top-right` par défaut.
- **Wizard — étape « Récapitulatif »** + guard de route + soumission → toast de succès / `ui-message` d'erreur serveur.

**Critères** : stepper pilotable au clavier ; le toast est annoncé par un lecteur d'écran ; le wizard complet fonctionne.

## Étape 6 — Qualité & checkpoint « pré-Signal Forms »

- Tests sur tous les composants (Vitest + `TestBed`, harness CDK en bonus).
- `npx nx lint` respecte les frontières (essaie d'importer l'app depuis la lib : le lint doit hurler).
- `npx nx build ui` → inspecte `dist/libs/ui` (FESM, `.d.ts`, `package.json`).
- **Bonus Optimus** : mode `unstyled` (global via `provideDsl({ unstyled: true })` ou `[unstyled]` par composant)
  et **pass-through** `[pt]="{ root: '...', label: '...' }"` pour injecter des classes sur les éléments internes.
- Event Hub v1 : liste d'évènements, wizard d'inscription complet, toast.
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

## Étape 8 — Migrer les contrôles du DS ✅

> **Programme modifié (2026-12-12)** : la version Reactive Forms est **conservée**. `libs/ui` reste en
> `ControlValueAccessor` ; une 2ᵉ lib, **`libs/ui-signals`** (`@dsl/ui-signals`), contient les 5 contrôles de
> formulaire réécrits en Signal Forms et réutilise tout le reste (thème, tokens, button, stepper…) depuis `@dsl/ui`.

**Concepts** : **`FormValueControl<T>`** (`value = model<T>()`) et **`FormCheckboxControl`**
(`checked = model<boolean>()`), inputs optionnels lus automatiquement par le framework
(`errors`, `disabled`, `touched`, `required`, `invalid`, `name`…).

**Fait**
1. `ui-select`, `ui-radiobutton` → `FormValueControl` ; `ui-checkbox` → `FormCheckboxControl` (binaire seulement).
   `uiInputText` : aucun contrat (`<input>` natif) — `[formField]` remplit ses inputs `invalid` / `touched`.
2. `ui-field-error` (`[field]="form.x"`) et `uiInputText` lisent l'état du champ en signaux.

**Critères** : `diff -ru libs/ui/src/lib/select libs/ui-signals/src/lib/select` montre clairement ce qui a disparu
(`NG_VALUE_ACCESSOR`, callbacks, ponts `toSignal`).

## Étape 9 — Un 2ᵉ wizard en Signal Forms ✅

**Fait** : `/events/:eventId/register-signals/:step` (`pages/registration-signals/`), **même architecture et mêmes
noms de fichiers** que la version Reactive Forms, qui reste en place : un signal `model` + un schéma par étape composé
avec `apply`, validation async « email déjà inscrit » (`validateHttp`), `submit()`, erreurs serveur.
`diff -r pages/registration pages/registration-signals` ne montre que ce qui vient de Signal Forms.

## Étape 10 — Checkpoint léger « post-Signal Forms »

- `npx nx e2e showcase-e2e` vert sur le wizard Reactive Forms (specs intactes : `git diff phase-1-done -- apps/showcase-e2e` vide).
  On ne fait **pas** tourner la suite sur le wizard Signal Forms (choix assumé).
- `NOTES.md` :
  - la décision d'archi : **deux libs côte à côte** plutôt que garder ou casser le `ControlValueAccessor` —
    pourquoi, ce que ça coûte (maintenance en double), et comment ça évite la double source de vérité ;
  - 5 choses que Signal Forms a simplifiées, 3 choses devenues moins évidentes.
- **`git tag phase-2-done`**

---

# PHASE 3 — Signal Store (`@ngrx/signals`), version courte

> **Programme modifié (2026-12-12)** : un seul terrain de jeu, la **liste des évènements** (`/events`), pour ne pas
> toucher aux deux wizards qu'on compare. Le store est surtout **pédagogique** : une page aussi simple n'en a pas
> vraiment besoin — l'enjeu est de voir chaque brique de `@ngrx/signals` sur un cas concret.
> 3 étapes, découpées en mini-étapes. L'ancien plan (étapes 11 → 14, `RegistrationWizardStore`) est abandonné.

```bash
npm i @ngrx/signals
```

Le store vit dans l'app : `apps/showcase/src/app/store/events.store.ts` (+ `.spec.ts`).
Avant d'affirmer un nom d'API : vérifier dans `node_modules/@ngrx/signals` (la lib évolue vite).

## Étape 11 — Premier store : les bases

**Concepts** : `signalStore`, `withState`, `withComputed`, `withMethods`, `patchState`, immutabilité,
`{ providedIn: 'root' }` vs store fourni par un composant (`providers: [EventsStore]`).

**À faire**
1. Enrichir les données mock (une dizaine d'évènements, plusieurs villes) pour que filtrer ait un sens.
2. `EventsStore` — état `{ events: EventSummary[], query: string, city: string | null, isLoading: boolean, error: string | null }`.
3. `withComputed` : `filteredEvents` (titre contient `query`, ville = `city`), `cities` (liste des villes, sans doublon), `count`.
4. `withMethods` : `setQuery(query)`, `setCity(city)`, `load()` (appelle `EventsApi.list()`, met à jour `isLoading` / `error`).
5. La page `/events` n'a plus d'état local : elle lit le store. Barre de filtre avec les contrôles de `@dsl/ui-signals`
   (`uiInputText` pour la recherche, `ui-select` pour la ville).

**Critères** : `httpResource` a disparu de la page ; les tests du store tournent **sans composant**
(`TestBed.inject(EventsStore)` + `EventsApi` mocké) ; tu sais dire ce que `patchState` remplace et pourquoi l'état est immuable.

## Étape 12 — Async, hooks et entités

**Concepts** : `rxMethod` (`@ngrx/signals/rxjs-interop`) avec `debounceTime` / `switchMap`, `withHooks` (`onInit`),
`withEntities` (`@ngrx/signals/entities` : `setAllEntities`, `updateEntity`, `entities`, `entityMap`, `ids`).

**À faire**
1. Chargement initial dans `withHooks.onInit` : la page n'appelle plus `load()`.
2. Recherche **côté serveur** debounced : `rxMethod<string>` sur `query` (300 ms, `switchMap` annule la requête
   précédente). L'API mock accepte `GET /api/events?q=…`.
3. Les évènements deviennent des **entités** (`withEntities<EventSummary>()`) au lieu d'un tableau.
4. **Favoris avec mise à jour optimiste** : une étoile par carte, `toggleFavorite(id)` met à jour l'entité
   **tout de suite**, appelle `PATCH /api/events/:id/favorite`, et **annule** (rollback) + toast d'erreur si le serveur
   refuse. L'API mock échoue pour un évènement précis, pour pouvoir le tester.

**Critères** : taper vite dans la recherche ne lance qu'une requête ; le rollback est testé (store seul, API mockée qui
échoue) ; l'étoile reste accessible (`<button aria-pressed>`).

## Étape 13 — Features réutilisables, tests, final

**Concepts** : `signalStoreFeature`, `type<…>()` pour contraindre ce qu'une feature attend du store, `withProps`.

**À faire**
1. `withRequestStatus()` : feature générique `{ requestStatus: 'idle' | 'pending' | 'fulfilled' | { error } }`
   + computed `isPending` / `isFulfilled` / `error`, et des helpers `setPending()`, `setFulfilled()`, `setError(e)`
   à passer à `patchState`. `EventsStore` remplace ses `isLoading` / `error` par cette feature.
2. `withLocalStorage(key, pick)` : persiste une partie de l'état (le filtre `query` / `city`) et la relit au démarrage.
3. **Décision d'archi** (dans `NOTES.md`) : la barre de filtre est-elle liée **en direct** au store
   (`[(value)]` → `setQuery`), ou passe-t-elle par un formulaire Signal Forms local (`linkedSignal` initialisé depuis
   le store, `patchState` au submit) ? Qui est la source de vérité ?

**Critères** : les deux features sont testées seules, sur un store de test minimal ;
`npx nx run-many -t lint test build e2e` vert ; `npx nx graph` : les frontières tiennent.
**`git tag phase-3-done`** + rétro dans `NOTES.md`.

**Bonus** : plugin Events (`@ngrx/signals/events`) pour un flux type Redux ; Storybook (`@nx/storybook`) pour le DS ;
publier `@dsl/ui` en local avec Verdaccio et le consommer depuis un autre projet.
