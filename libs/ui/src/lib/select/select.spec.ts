import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ICONS } from '../icons/icons';
import { Select } from './select';

// =====================================================================================================
// Mini-étape 4.4.1 : le DÉCLENCHEUR seul (pas encore de liste).
// Un <button role="combobox"> : bouton natif = focus, disabled, Entrée/Espace et <label for> gratuits.
// Il affiche le label de l'option choisie, ou le placeholder.
// =====================================================================================================

interface Country {
  code: string;
  name: string;
}

const COUNTRIES: Country[] = [
  { code: 'fr', name: 'France' },
  { code: 'be', name: 'Belgique' },
  { code: 'ch', name: 'Suisse' },
];

const trigger = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`) as HTMLButtonElement;
const host = (fixture: ComponentFixture<unknown>, id: string) =>
  trigger(fixture, id).closest('ui-select') as HTMLElement;
const shownText = (fixture: ComponentFixture<unknown>, id: string) =>
  trigger(fixture, id).querySelector('.ui-select-label')?.textContent?.trim();

@Component({
  imports: [Select, ReactiveFormsModule],
  template: `
    <label for="country">Pays</label>
    <ui-select
      inputId="country"
      [options]="countries"
      optionLabel="name"
      optionValue="code"
      placeholder="Choisir un pays"
      [formControl]="country"
    />
  `,
})
class ObjectsHost {
  readonly countries = COUNTRIES;
  readonly country = new FormControl<string | null>(null);
}

describe('Select — déclencheur (rendu)', () => {
  let fixture: ComponentFixture<ObjectsHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ObjectsHost);
    await fixture.whenStable();
  });

  it('rend un <button type="button" role="combobox">', () => {
    const button = trigger(fixture, 'country');
    expect(button.tagName).toBe('BUTTON');
    expect(button.type).toBe('button'); // jamais submit : il est souvent DANS un <form>
    expect(button.getAttribute('role')).toBe('combobox');
    expect(button.classList).toContain('ui-select-trigger');
  });

  it('annonce une liste fermée : aria-haspopup="listbox", aria-expanded="false"', () => {
    const button = trigger(fixture, 'country');
    expect(button.getAttribute('aria-haspopup')).toBe('listbox');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it("pose la classe ui-select sur l'hôte", () => {
    expect(host(fixture, 'country').classList).toContain('ui-select');
  });

  it('le <label for> nomme le combobox (un <button> est « labelable »)', () => {
    expect(trigger(fixture, 'country').labels?.[0]?.textContent).toBe('Pays');
  });

  it('dessine un chevron décoratif, caché aux lecteurs d\'écran', () => {
    const svg = trigger(fixture, 'country').querySelector('svg.ui-select-dropdown-icon');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelector('path')?.getAttribute('d')).toBe(ICONS['chevron-down']);
  });

  it('sans valeur : affiche le placeholder, avec la classe ui-select-placeholder', () => {
    expect(shownText(fixture, 'country')).toBe('Choisir un pays');
    expect(trigger(fixture, 'country').querySelector('.ui-select-label')?.classList).toContain(
      'ui-select-placeholder',
    );
    expect(host(fixture, 'country').classList).not.toContain('ui-select-filled');
  });

  it('sans inputId : pas d\'attribut id (ni vide, ni « undefined »)', async () => {
    @Component({ imports: [Select], template: `<ui-select [options]="['a']" />` })
    class Bare {}
    const bare = TestBed.createComponent(Bare);
    await bare.whenStable();
    const button = (bare.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    expect(button.hasAttribute('id')).toBe(false);
  });
});

describe('Select — writeValue (contrôle → affichage)', () => {
  let fixture: ComponentFixture<ObjectsHost>;
  let country: FormControl<string | null>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ObjectsHost);
    country = fixture.componentInstance.country;
    await fixture.whenStable();
  });

  it('optionValue="code" : la valeur "be" affiche le optionLabel "Belgique"', async () => {
    country.setValue('be');
    await fixture.whenStable();
    expect(shownText(fixture, 'country')).toBe('Belgique');
  });

  it("avec une valeur : classe ui-select-filled sur l'hôte, plus de ui-select-placeholder", async () => {
    country.setValue('fr');
    await fixture.whenStable();
    expect(host(fixture, 'country').classList).toContain('ui-select-filled');
    expect(trigger(fixture, 'country').querySelector('.ui-select-label')?.classList).not.toContain(
      'ui-select-placeholder',
    );
  });

  it('une valeur absente des options → placeholder, pas filled', async () => {
    country.setValue('xx');
    await fixture.whenStable();
    expect(shownText(fixture, 'country')).toBe('Choisir un pays');
    expect(host(fixture, 'country').classList).not.toContain('ui-select-filled');
  });

  it('reset() → retour au placeholder', async () => {
    country.setValue('ch');
    await fixture.whenStable();
    country.reset();
    await fixture.whenStable();
    expect(shownText(fixture, 'country')).toBe('Choisir un pays');
  });

  it("n'émet rien quand le formulaire écrit (pas de boucle writeValue → onChange)", async () => {
    let emitted = 0;
    country.valueChanges.subscribe(() => emitted++);
    country.setValue('fr'); // 1 émission : celle du setValue lui-même
    await fixture.whenStable();
    expect(emitted).toBe(1);
  });
});

// Les options arrivent APRÈS la valeur (typique : liste chargée depuis une API).
@Component({
  imports: [Select, ReactiveFormsModule],
  template: `<ui-select inputId="late" [options]="options()" optionLabel="name" optionValue="code" [formControl]="ctrl" />`,
})
class LateOptionsHost {
  readonly options = signal<Country[]>([]);
  readonly ctrl = new FormControl<string | null>('ch');
}

describe('Select — options chargées après la valeur', () => {
  it('le label apparaît quand les options arrivent (computed, pas un calcul figé dans writeValue)', async () => {
    const fixture = TestBed.createComponent(LateOptionsHost);
    await fixture.whenStable();
    expect(host(fixture, 'late').classList).not.toContain('ui-select-filled');

    fixture.componentInstance.options.set(COUNTRIES);
    await fixture.whenStable();
    expect(shownText(fixture, 'late')).toBe('Suisse');
    expect(host(fixture, 'late').classList).toContain('ui-select-filled');
  });
});

// Les autres formes d'options, comme Optimus :
// - primitives (pas de optionLabel / optionValue) : l'option EST le label et la valeur ;
// - optionLabel SANS optionValue : la valeur est l'OBJET entier.
@Component({
  imports: [Select, ReactiveFormsModule],
  template: `
    <ui-select inputId="prim" [options]="sizes" [formControl]="size" />
    <ui-select inputId="obj" [options]="countries" optionLabel="name" [formControl]="whole" />
  `,
})
class ShapesHost {
  readonly sizes = ['S', 'M', 'L'];
  readonly size = new FormControl<string | null>('M');
  readonly countries = COUNTRIES;
  readonly whole = new FormControl<Country | null>(COUNTRIES[2]);
}

describe('Select — formes d\'options', () => {
  let fixture: ComponentFixture<ShapesHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ShapesHost);
    await fixture.whenStable();
  });

  it('options primitives : la valeur "M" affiche "M"', () => {
    expect(shownText(fixture, 'prim')).toBe('M');
  });

  it("optionLabel sans optionValue : la valeur est l'objet, affiché par son name", () => {
    expect(shownText(fixture, 'obj')).toBe('Suisse');
  });

  it("optionLabel sans optionValue : un objet ÉGAL mais pas IDENTIQUE n'est pas trouvé (===)", async () => {
    fixture.componentInstance.whole.setValue({ code: 'ch', name: 'Suisse' });
    await fixture.whenStable();
    expect(host(fixture, 'obj').classList).not.toContain('ui-select-filled');
  });
});

describe('Select — états (disabled, touched, invalid, fluid)', () => {
  let fixture: ComponentFixture<ObjectsHost>;
  let country: FormControl<string | null>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ObjectsHost);
    country = fixture.componentInstance.country;
    await fixture.whenStable();
  });

  it('control.disable() désactive le bouton et grise le composant', async () => {
    country.disable();
    await fixture.whenStable();
    expect(trigger(fixture, 'country').disabled).toBe(true);
    expect(host(fixture, 'country').classList).toContain('ui-select-disabled');

    country.enable();
    await fixture.whenStable();
    expect(trigger(fixture, 'country').disabled).toBe(false);
    expect(host(fixture, 'country').classList).not.toContain('ui-select-disabled');
  });

  it('blur → touched', () => {
    expect(country.touched).toBe(false);
    trigger(fixture, 'country').dispatchEvent(new Event('blur'));
    expect(country.touched).toBe(true);
  });
});

@Component({
  imports: [Select],
  template: `
    <ui-select inputId="off" [options]="['a']" disabled />
    <ui-select inputId="bad" [options]="['a']" [invalid]="invalid()" />
    <ui-select inputId="wide" [options]="['a']" fluid />
  `,
})
class InputsHost {
  readonly invalid = signal(true);
}

describe('Select — inputs disabled / invalid / fluid', () => {
  let fixture: ComponentFixture<InputsHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(InputsHost);
    await fixture.whenStable();
  });

  it('disabled (attribut nu) désactive le bouton', () => {
    expect(trigger(fixture, 'off').disabled).toBe(true);
    expect(host(fixture, 'off').classList).toContain('ui-select-disabled');
  });

  it('[invalid] pose ui-invalid + aria-invalid, et les retire', async () => {
    expect(host(fixture, 'bad').classList).toContain('ui-invalid');
    expect(trigger(fixture, 'bad').getAttribute('aria-invalid')).toBe('true');

    fixture.componentInstance.invalid.set(false);
    await fixture.whenStable();
    expect(host(fixture, 'bad').classList).not.toContain('ui-invalid');
    expect(trigger(fixture, 'bad').hasAttribute('aria-invalid')).toBe(false);
  });

  it('fluid (attribut nu) → classe ui-select-fluid', () => {
    expect(host(fixture, 'wide').classList).toContain('ui-select-fluid');
    expect(host(fixture, 'off').classList).not.toContain('ui-select-fluid');
  });
});

// ngModel : writeValue est asynchrone → whenStable.
@Component({
  imports: [Select, FormsModule],
  template: `<ui-select inputId="tpl" [options]="['S', 'M', 'L']" [(ngModel)]="size" />`,
})
class NgModelHost {
  readonly size = signal('L');
}

describe('Select — ngModel', () => {
  it('affiche la valeur liée par [(ngModel)]', async () => {
    const fixture = TestBed.createComponent(NgModelHost);
    await fixture.whenStable();
    expect(shownText(fixture, 'tpl')).toBe('L');

    fixture.componentInstance.size.set('S');
    await fixture.whenStable();
    expect(shownText(fixture, 'tpl')).toBe('S');
  });
});

// =====================================================================================================
// Mini-étape 4.4.2 : la LISTE en overlay CDK. Elle est rendue hors du composant (dans le conteneur
// d'overlay) : on la cherche donc dans `document`, pas dans fixture.nativeElement.
// =====================================================================================================

const listbox = () => document.querySelector('[role="listbox"]') as HTMLElement | null;
const optionEls = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
// Le key manager du CDK lit `event.keyCode` (déprécié mais toujours rempli par les navigateurs) ;
// un `new KeyboardEvent` de test ne le remplit pas : on le pose à la main.
const KEY_CODES: Record<string, number> = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, End: 35, Home: 36, ArrowUp: 38, ArrowDown: 40 };
const key = (el: HTMLElement, k: string) => {
  const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  const code = KEY_CODES[k] ?? k.toUpperCase().charCodeAt(0);
  Object.defineProperty(event, 'keyCode', { get: () => code });
  return el.dispatchEvent(event);
};

describe('Select — liste (overlay)', () => {
  let fixture: ComponentFixture<ObjectsHost>;
  let country: FormControl<string | null>;
  let button: HTMLButtonElement;

  const openList = async () => {
    button.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(ObjectsHost);
    country = fixture.componentInstance.country;
    await fixture.whenStable();
    button = trigger(fixture, 'country');
  });

  afterEach(() => fixture.destroy()); // retire l'overlay du document entre deux tests

  it('fermée au départ : pas de listbox dans le document', () => {
    expect(listbox()).toBeNull();
  });

  it('un clic ouvre la listbox, liée au combobox (aria-expanded, aria-controls)', async () => {
    await openList();
    expect(listbox()).toBeTruthy();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe(listbox()?.id);
    expect(host(fixture, 'country').classList).toContain('ui-select-open');
  });

  it('affiche une option par élément, avec son optionLabel', async () => {
    await openList();
    expect(optionEls().map((o) => o.textContent?.trim())).toEqual(['France', 'Belgique', 'Suisse']);
  });

  it('cliquer une option la sélectionne (valeur = optionValue), ferme la liste, rend le focus', async () => {
    await openList();
    optionEls()[1].click();
    await fixture.whenStable();
    expect(country.value).toBe('be');
    expect(shownText(fixture, 'country')).toBe('Belgique');
    expect(listbox()).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('marque l\'option sélectionnée : aria-selected="true" sur elle seule', async () => {
    country.setValue('ch');
    await fixture.whenStable();
    await openList();
    expect(optionEls().map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true']);
  });

  it('un 2e clic sur le déclencheur referme la liste', async () => {
    await openList();
    await openList();
    expect(listbox()).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('un clic en dehors ferme la liste sans rien choisir', async () => {
    await openList();
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.body.click();
    await fixture.whenStable();
    expect(listbox()).toBeNull();
    expect(country.value).toBeNull();
  });

  it('re-choisir la même option n\'émet pas de nouvelle valeur', async () => {
    country.setValue('fr');
    await fixture.whenStable();
    let emitted = 0;
    country.valueChanges.subscribe(() => emitted++);
    await openList();
    optionEls()[0].click();
    expect(emitted).toBe(0);
  });

  it('control.disable() pendant que la liste est ouverte la ferme', async () => {
    await openList();
    country.disable();
    await fixture.whenStable();
    expect(listbox()).toBeNull();
  });
});

@Component({
  imports: [Select],
  template: `<ui-select inputId="empty" [options]="[]" emptyMessage="Rien à choisir" />`,
})
class EmptyHost {}

describe('Select — liste vide', () => {
  it('affiche emptyMessage', async () => {
    const fixture = TestBed.createComponent(EmptyHost);
    await fixture.whenStable();
    trigger(fixture, 'empty').click();
    await fixture.whenStable();
    expect(listbox()?.textContent?.trim()).toBe('Rien à choisir');
    fixture.destroy();
  });
});

// =====================================================================================================
// Mini-étape 4.4.3 : le CLAVIER. Le focus reste sur le bouton ; l'option « active » est désignée par
// aria-activedescendant (ActiveDescendantKeyManager du CDK).
// =====================================================================================================

describe('Select — clavier', () => {
  let fixture: ComponentFixture<ObjectsHost>;
  let country: FormControl<string | null>;
  let button: HTMLButtonElement;

  const press = async (k: string) => {
    key(button, k);
    await fixture.whenStable();
  };
  const activeLabel = () => document.getElementById(button.getAttribute('aria-activedescendant') ?? '')?.textContent?.trim();

  beforeEach(async () => {
    fixture = TestBed.createComponent(ObjectsHost);
    country = fixture.componentInstance.country;
    await fixture.whenStable();
    button = trigger(fixture, 'country');
    button.focus();
  });

  afterEach(() => fixture.destroy());

  it.each(['ArrowDown', 'ArrowUp', 'Enter', ' '])('%j ouvre la liste', async (k) => {
    await press(k);
    expect(listbox()).toBeTruthy();
  });

  it("à l'ouverture, active la 1re option s'il n'y a pas de valeur", async () => {
    await press('ArrowDown');
    expect(activeLabel()).toBe('France');
    expect(optionEls()[0].classList).toContain('ui-select-option-focused');
  });

  it("à l'ouverture, active l'option SÉLECTIONNÉE s'il y en a une", async () => {
    country.setValue('ch');
    await fixture.whenStable();
    await press('ArrowDown');
    expect(activeLabel()).toBe('Suisse');
  });

  it('les flèches déplacent l\'option active, sans boucler aux extrémités', async () => {
    await press('ArrowDown'); // ouvre → France
    await press('ArrowDown');
    expect(activeLabel()).toBe('Belgique');
    await press('ArrowDown');
    await press('ArrowDown'); // déjà sur la dernière
    expect(activeLabel()).toBe('Suisse');
    await press('ArrowUp');
    expect(activeLabel()).toBe('Belgique');
  });

  it('Home / End vont à la première / dernière option', async () => {
    await press('ArrowDown');
    await press('End');
    expect(activeLabel()).toBe('Suisse');
    await press('Home');
    expect(activeLabel()).toBe('France');
  });

  it('Entrée choisit l\'option active et ferme', async () => {
    await press('ArrowDown');
    await press('ArrowDown');
    await press('Enter');
    expect(country.value).toBe('be');
    expect(listbox()).toBeNull();
    expect(button.hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('Espace choisit aussi', async () => {
    await press('ArrowDown');
    await press('End');
    await press(' ');
    expect(country.value).toBe('ch');
  });

  it('Échap ferme sans choisir', async () => {
    await press('ArrowDown');
    await press('ArrowDown');
    await press('Escape');
    expect(listbox()).toBeNull();
    expect(country.value).toBeNull();
  });

  it('Tab ferme sans choisir', async () => {
    await press('ArrowDown');
    await press('Tab');
    expect(listbox()).toBeNull();
    expect(country.value).toBeNull();
  });

  it('taper une lettre active l\'option qui commence par cette lettre (typeahead)', async () => {
    vi.useFakeTimers();
    try {
      key(button, 'ArrowDown');
      await vi.runAllTimersAsync();
      key(button, 's');
      await vi.advanceTimersByTimeAsync(250); // le typeahead attend la fin de la frappe
      expect(activeLabel()).toBe('Suisse');
    } finally {
      vi.useRealTimers();
    }
  });

  it('Entrée sur le bouton n\'ouvre pas puis ne referme pas aussitôt (pas de double déclenchement)', async () => {
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    button.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true); // sinon le navigateur ajouterait un clic → toggle → fermé
  });
});

// =====================================================================================================
// Mini-étape 4.4.4 : showClear.
// =====================================================================================================

@Component({
  imports: [Select, ReactiveFormsModule],
  template: `<ui-select inputId="clr" [options]="['S', 'M', 'L']" showClear [formControl]="size" />`,
})
class ClearHost {
  readonly size = new FormControl<string | null>('M');
}

describe('Select — showClear', () => {
  let fixture: ComponentFixture<ClearHost>;
  const clearButton = () =>
    (fixture.nativeElement as HTMLElement).querySelector('button.ui-select-clear') as HTMLButtonElement | null;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ClearHost);
    await fixture.whenStable();
  });

  it('affiche un bouton × nommé, de type button, quand une valeur est choisie', () => {
    expect(clearButton()?.getAttribute('aria-label')).toBe('Effacer la sélection');
    expect(clearButton()?.type).toBe('button');
  });

  it('cliquer × remet la valeur à null et rend le focus au combobox', async () => {
    clearButton()?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.size.value).toBeNull();
    expect(shownText(fixture, 'clr')).toBe('');
    expect(document.activeElement).toBe(trigger(fixture, 'clr'));
  });

  it('pas de × sans valeur, ni quand le contrôle est désactivé', async () => {
    fixture.componentInstance.size.setValue(null);
    await fixture.whenStable();
    expect(clearButton()).toBeNull();

    fixture.componentInstance.size.setValue('S');
    fixture.componentInstance.size.disable();
    await fixture.whenStable();
    expect(clearButton()).toBeNull();
  });
});
