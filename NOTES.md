# NOTES — décisions et retours d'expérience

## Phase 2 — Signal Forms

### Décision d'archi (étape 8) : deux libs côte à côte

Le programme proposait deux voies : garder le `ControlValueAccessor` **en plus** de Signal Forms dans les mêmes
composants, ou le **supprimer** (casser la compat Reactive Forms). On a pris une 3ᵉ voie :

- `libs/ui` (`@dsl/ui`) reste **intact**, en `ControlValueAccessor` + Reactive Forms ;
- `libs/ui-signals` (`@dsl/ui-signals`) contient **uniquement les 5 contrôles de formulaire** (checkbox, radiobutton,
  select, uiInputText, field-error) réécrits en `FormCheckboxControl` / `FormValueControl`. Tout le reste
  (thème, tokens, CSS, button, message, stepper, toast, icônes, messages d'erreur) est réutilisé depuis `@dsl/ui`.

**Pourquoi**
- Projet d'apprentissage : garder les deux versions permet de **comparer** (`diff -ru libs/ui/src/lib/select
  libs/ui-signals/src/lib/select`, et les deux wizards `pages/registration` / `pages/registration-signals`, construits
  sur la même architecture pour que le diff ne montre que ce qui vient de Signal Forms).
- Aucun consommateur n'est cassé : le wizard Reactive Forms et sa suite E2E n'ont pas bougé.

**Ce que ça coûte**
- Deux versions de chaque contrôle à maintenir (un correctif d'accessibilité est à faire deux fois).
- Une dépendance de `ui-signals` vers `ui` (peerDep) : les deux libs doivent évoluer ensemble.

**Pas de double source de vérité** : c'était le risque d'un composant qui serait à la fois CVA **et**
`FormValueControl` (deux états à synchroniser : `writeValue`/`onChange` d'un côté, le `model()` de l'autre).
Ici un composant est **soit** l'un, **soit** l'autre ; la valeur vit à un seul endroit (le `FormControl` dans un cas,
le signal modèle du formulaire dans l'autre).

En production, avec un seul consommateur qui migre entièrement, on aurait plutôt supprimé le CVA ;
`@angular/forms/signals/compat` offre un pont si un vieux formulaire doit cohabiter.

### 5 choses que Signal Forms a simplifiées

1. **Les contrôles du DS** : plus de `NG_VALUE_ACCESSOR`, `writeValue`, `registerOnChange`, `registerOnTouched`,
   `setDisabledState`, ni de ponts `toSignal` vers `NgControl`. Un `model()` + quelques inputs du contrat suffisent
   (`ui-checkbox` : 98 → 56 lignes). Le `RadioRegistry` disparaît : tous les boutons lisent le même signal.
2. **Les règles dynamiques sont déclaratives** : `hidden` (carte étudiante, TVA) et `disabled` (« même adresse »)
   dans le schéma remplacent les abonnements `valueChanges` + `addValidators` / `enable()` / `disable()`. Un champ
   caché ou désactivé n'est pas validé : pas besoin de retirer ses validateurs à la main.
3. **Les messages d'erreur sont dans le schéma** (`required(p, { message })`) : plus de `provideErrorMessages`,
   et `ui-field-error` n'a qu'à lire `[field]`.
4. **La soumission** : `submit(fields, { action, onInvalid })` marque tout comme touché, expose `submitting()`
   (fini la garde anti double-clic maison) et permet de cibler une erreur serveur sur un champ.
5. **Le focus sur la première erreur** : `errorSummary()[0].fieldTree().focusBoundControl()` remplace
   `focus-first-invalid.ts` (qui parcourait le DOM). Et `[formField]` remplit tout seul `invalid`, `touched`,
   `required`, `disabled`, `name` sur nos composants : plus de `showErrors()` ni de signaux `xxxInvalid`.

### 3 choses devenues moins évidentes

1. **Le contrat est strict et ses erreurs sont déroutantes** : poser `[invalid]` ou `name` à la main sur un élément
   qui a `[formField]` → erreur de compilation NG8022 ; `name` doit être un `input('')` (pas `string | undefined`) ;
   un `FormValueControl` n'a pas le droit d'avoir une propriété `checked` (d'où `isChecked`).
2. **Le timing de la validation async** : juste après une saisie, la nouvelle requête `validateHttp` n'est pas encore
   partie (debounce) — le champ n'est ni `pending` ni `valid`, et l'ancienne erreur est encore là. Pour décider
   « Suivant », il faut `await ApplicationRef.whenStable()` avant de lire `valid()`.
3. **La forme du modèle est imposée par les contrôles** : `FormCheckboxControl` est binaire, donc les ateliers
   (un tableau d'ids en Reactive Forms) deviennent un tableau `{ id, selected }` validé par `validate`, et il faut
   reconvertir à l'envoi (`toRequest`). Le modèle du formulaire n'est plus forcément celui de l'API.

### Checkpoint (étape 10)

- E2E : 10 scénarios verts sur le wizard Reactive Forms ; `git diff phase-1-done -- apps/showcase-e2e` vide.
  La suite ne tourne pas sur le wizard Signal Forms (choix assumé, cf. `PROGRAMME.md`).

## Phase 3 — Signal Store

### Décision d'archi (étape 13) : la barre de filtre est liée EN DIRECT au store

La recherche et la ville de `/events` appellent `store.setQuery()` / `store.setCity()` à chaque frappe / choix,
et les champs réaffichent `store.query()` / `store.city()`. Pas de formulaire Signal Forms local.

**Pourquoi**
- Le filtre n'a **pas de validation** ni de bouton « Valider » : chaque valeur intermédiaire est valide et doit
  s'appliquer tout de suite. Un `form()` local + `linkedSignal` + `patchState` au submit ajouterait une 2ᵉ copie de
  l'état (et la question « laquelle est à jour ? ») sans rien apporter.
- Le store est **la seule source de vérité** : « Effacer les filtres », la restauration depuis le localStorage
  (`withLocalStorage`) et la recherche serveur (`rxMethod` branché sur le signal `query`) mettent tous à jour le même
  état, et les champs suivent.
- Le coût (une requête par frappe) est réglé **dans le store** : `debounceTime` + `distinctUntilChanged` +
  `switchMap` dans le `rxMethod`.

**Quand j'aurais choisi un formulaire local** : un vrai formulaire (champs obligatoires, erreurs, bouton
« Rechercher », possibilité d'annuler) — le brouillon vit dans le `form()`, le store ne reçoit que la version validée.

### Ce que le Signal Store m'a apporté (et ce qui est moins évident)

- **+** Les features se composent dans l'ordre : chacune voit ce que les précédentes ont déclaré
  (`withComputed` qui lit un autre `withComputed`, `withMethods` qui lit `_api` de `withProps`).
- **+** `patchState` accepte plusieurs mises à jour d'un coup : `patchState(store, setAllEntities(events), setFulfilled())`.
- **+** Les features réutilisables (`withRequestStatus`, `withLocalStorage`) se testent seules sur un store de test minimal.
- **+** `rxMethod` accepte un signal : `store.search(store.query)` relance la recherche à chaque changement.
- **−** Les erreurs de typage d'une chaîne de features sont illisibles (TS2769 sur tout `signalStore` pour une
  contrainte `type<…>()` mal placée) ; l'ordre des features compte, même pour le typage.
- **−** Le privé par `_` n'est qu'une convention de typage : à l'exécution, le membre existe sur l'instance.
- **−** Tester un `rxMethod` debounced demande les faux timers + `TestBed.tick()` (l'effet qui lit le signal).
