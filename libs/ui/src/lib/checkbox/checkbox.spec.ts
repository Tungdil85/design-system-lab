import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ICONS } from '../icons/icons';
import { Checkbox } from './checkbox';

// Mini-étape 4.1 : ui-checkbox en mode `binary` (une case seule, valeur true / false).
// Critères du programme : marche avec [formControl], formControlName ET ngModel ; control.disable() grise ;
// touched passe à true au blur.

const nativeInput = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`) as HTMLInputElement;
const host = (fixture: ComponentFixture<unknown>, id: string) =>
  nativeInput(fixture, id).closest('ui-checkbox') as HTMLElement;

@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `
    <ui-checkbox binary inputId="cgu" [formControl]="cgu" />
    <label for="cgu">J'accepte les CGU</label>

    <form [formGroup]="form">
      <ui-checkbox binary inputId="news" formControlName="newsletter" />
    </form>
  `,
})
class ReactiveHost {
  readonly cgu = new FormControl(false, { nonNullable: true });
  readonly form = new FormGroup({ newsletter: new FormControl(true, { nonNullable: true }) });
}

describe('Checkbox (binary) — rendu', () => {
  let fixture: ComponentFixture<ReactiveHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ReactiveHost);
    await fixture.whenStable();
  });

  it('rend un vrai <input type="checkbox"> avec l\'id demandé (inputId)', () => {
    const input = nativeInput(fixture, 'cgu');
    expect(input.type).toBe('checkbox');
    expect(input.classList).toContain('ui-checkbox-input');
  });

  it('pose la classe ui-checkbox sur l\'hôte', () => {
    expect(host(fixture, 'cgu').classList).toContain('ui-checkbox');
  });

  it('le <label for> nomme la case (nom accessible)', () => {
    expect(nativeInput(fixture, 'cgu').labels?.[0]?.textContent).toBe("J'accepte les CGU");
  });

  it('dessine une case décorative, cachée aux lecteurs d\'écran', () => {
    const box = host(fixture, 'cgu').querySelector('.ui-checkbox-box');
    expect(box).toBeTruthy();
    expect(box?.getAttribute('aria-hidden')).toBe('true');
  });

  it("n'affiche l'icône check que si la case est cochée", async () => {
    const icon = () => host(fixture, 'cgu').querySelector('svg.ui-checkbox-icon path');
    expect(icon()).toBeNull();

    fixture.componentInstance.cgu.setValue(true);
    await fixture.whenStable();
    expect(icon()?.getAttribute('d')).toBe(ICONS.check);
  });
});

describe('Checkbox (binary) — ControlValueAccessor', () => {
  let fixture: ComponentFixture<ReactiveHost>;
  let cgu: FormControl<boolean>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ReactiveHost);
    cgu = fixture.componentInstance.cgu;
    await fixture.whenStable();
  });

  describe('writeValue (formulaire → case)', () => {
    it('reflète la valeur initiale', () => {
      expect(nativeInput(fixture, 'cgu').checked).toBe(false);
      expect(nativeInput(fixture, 'news').checked).toBe(true);
    });

    it('suit setValue()', async () => {
      cgu.setValue(true);
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').checked).toBe(true);
      expect(host(fixture, 'cgu').classList).toContain('ui-checkbox-checked');

      cgu.setValue(false);
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').checked).toBe(false);
      expect(host(fixture, 'cgu').classList).not.toContain('ui-checkbox-checked');
    });

    it('traite null (reset) comme décoché', async () => {
      cgu.setValue(true);
      await fixture.whenStable();
      (cgu as FormControl<boolean | null>).setValue(null);
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').checked).toBe(false);
    });
  });

  describe('registerOnChange (case → formulaire)', () => {
    it('un clic coche puis décoche, et met à jour le contrôle', async () => {
      nativeInput(fixture, 'cgu').click();
      await fixture.whenStable();
      expect(cgu.value).toBe(true);
      expect(host(fixture, 'cgu').classList).toContain('ui-checkbox-checked');

      nativeInput(fixture, 'cgu').click();
      await fixture.whenStable();
      expect(cgu.value).toBe(false);
    });

    it('un clic sur le <label for> coche aussi la case', async () => {
      ((fixture.nativeElement as HTMLElement).querySelector('label[for="cgu"]') as HTMLLabelElement).click();
      await fixture.whenStable();
      expect(cgu.value).toBe(true);
    });

    it('marche avec formControlName', async () => {
      nativeInput(fixture, 'news').click();
      await fixture.whenStable();
      expect(fixture.componentInstance.form.controls.newsletter.value).toBe(false);
    });

    it("n'écrit pas dans le contrôle quand c'est le formulaire qui change la valeur (pas de boucle)", async () => {
      const spy = vi.fn();
      cgu.valueChanges.subscribe(spy);
      cgu.setValue(true);
      await fixture.whenStable();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('registerOnTouched', () => {
    it('passe le contrôle à touched quand on quitte la case (blur)', async () => {
      expect(cgu.touched).toBe(false);
      nativeInput(fixture, 'cgu').dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(cgu.touched).toBe(true);
    });
  });

  describe('setDisabledState', () => {
    it('control.disable() désactive la case native et grise le composant', async () => {
      cgu.disable();
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').disabled).toBe(true);
      expect(host(fixture, 'cgu').classList).toContain('ui-checkbox-disabled');

      cgu.enable();
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').disabled).toBe(false);
      expect(host(fixture, 'cgu').classList).not.toContain('ui-checkbox-disabled');
    });
  });
});

// ngModel : writeValue est appelé de façon ASYNCHRONE (une micro-tâche après le rendu) → whenStable.
@Component({
  imports: [Checkbox, FormsModule],
  template: `<ui-checkbox binary inputId="tpl" [(ngModel)]="accepted" />`,
})
class NgModelHost {
  readonly accepted = signal(true);
}

describe('Checkbox (binary) — ngModel', () => {
  it('lit et écrit la valeur via [(ngModel)]', async () => {
    const fixture = TestBed.createComponent(NgModelHost);
    await fixture.whenStable();
    expect(nativeInput(fixture, 'tpl').checked).toBe(true);

    nativeInput(fixture, 'tpl').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.accepted()).toBe(false);
  });
});

// Sans formulaire : les inputs disabled / invalid du composant lui-même.
@Component({
  imports: [Checkbox],
  template: `
    <ui-checkbox binary inputId="off" disabled />
    <ui-checkbox binary inputId="bad" [invalid]="invalid()" />
  `,
})
class InputsHost {
  readonly invalid = signal(true);
}

describe('Checkbox — inputs disabled / invalid', () => {
  it('disabled (attribut nu) désactive la case', async () => {
    const fixture = TestBed.createComponent(InputsHost);
    await fixture.whenStable();
    expect(nativeInput(fixture, 'off').disabled).toBe(true);
    expect(host(fixture, 'off').classList).toContain('ui-checkbox-disabled');
  });

  it('invalid pose ui-invalid et aria-invalid="true" sur la case native, et les retire ensuite', async () => {
    const fixture = TestBed.createComponent(InputsHost);
    await fixture.whenStable();
    expect(host(fixture, 'bad').classList).toContain('ui-invalid');
    expect(nativeInput(fixture, 'bad').getAttribute('aria-invalid')).toBe('true');

    fixture.componentInstance.invalid.set(false);
    await fixture.whenStable();
    expect(host(fixture, 'bad').classList).not.toContain('ui-invalid');
    expect(nativeInput(fixture, 'bad').hasAttribute('aria-invalid')).toBe(false);
  });
});

// trueValue / falseValue (comme Optimus) : la case est cochée si et SEULEMENT SI valeur === trueValue,
// et un clic émet trueValue / falseValue. Par défaut true / false : comparaison stricte, plus de `!!valeur`.
@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `
    <ui-checkbox binary inputId="def" [formControl]="def" />
    <ui-checkbox binary inputId="yn" trueValue="Y" falseValue="N" [formControl]="yn" />
    <ui-checkbox binary inputId="num" [trueValue]="1" [falseValue]="0" [formControl]="num" />
  `,
})
class TrueFalseHost {
  readonly def = new FormControl<unknown>(null);
  readonly yn = new FormControl<unknown>('N');
  readonly num = new FormControl<unknown>(1);
}

describe('Checkbox (binary) — trueValue / falseValue', () => {
  let fixture: ComponentFixture<TrueFalseHost>;
  let host_: TrueFalseHost;

  beforeEach(async () => {
    fixture = TestBed.createComponent(TrueFalseHost);
    host_ = fixture.componentInstance;
    await fixture.whenStable();
  });

  const checkedAfter = async (ctrl: FormControl<unknown>, id: string, value: unknown) => {
    ctrl.setValue(value);
    await fixture.whenStable();
    return nativeInput(fixture, id).checked;
  };

  describe('par défaut (true / false)', () => {
    it.each([
      [true, true],
      [false, false],
      [null, false],
      [undefined, false],
      // Comparaison stricte : plus de valeurs « truthy » qui cochent par erreur.
      [1, false],
      ['Y', false],
      ['false', false],
      ['N', false],
    ])('writeValue(%j) → cochée = %s', async (value, expected) => {
      expect(await checkedAfter(host_.def, 'def', value)).toBe(expected);
    });

    it('un clic émet des booléens', async () => {
      nativeInput(fixture, 'def').click();
      expect(host_.def.value).toBe(true);
      nativeInput(fixture, 'def').click();
      expect(host_.def.value).toBe(false);
    });
  });

  describe('trueValue="Y" falseValue="N"', () => {
    it("'N' au départ → décochée (le piège du `!!'N'` a disparu)", () => {
      expect(nativeInput(fixture, 'yn').checked).toBe(false);
    });

    it.each([
      ['Y', true],
      ['N', false],
      [true, false], // true n'est PAS la trueValue
      [null, false],
    ])('writeValue(%j) → cochée = %s', async (value, expected) => {
      expect(await checkedAfter(host_.yn, 'yn', value)).toBe(expected);
    });

    it("un clic émet 'Y' puis 'N' : le format de l'API est conservé", async () => {
      nativeInput(fixture, 'yn').click();
      expect(host_.yn.value).toBe('Y');
      nativeInput(fixture, 'yn').click();
      expect(host_.yn.value).toBe('N');
    });

    it("aller-retour : 'Y' → décocher → recocher redonne 'Y' (plus de perte d'information)", async () => {
      await checkedAfter(host_.yn, 'yn', 'Y');
      nativeInput(fixture, 'yn').click();
      nativeInput(fixture, 'yn').click();
      expect(host_.yn.value).toBe('Y');
    });

    it("pose la classe ui-checkbox-checked selon trueValue", async () => {
      await checkedAfter(host_.yn, 'yn', 'Y');
      expect(host(fixture, 'yn').classList).toContain('ui-checkbox-checked');
      await checkedAfter(host_.yn, 'yn', 'N');
      expect(host(fixture, 'yn').classList).not.toContain('ui-checkbox-checked');
    });
  });

  describe('[trueValue]="1" [falseValue]="0"', () => {
    it('1 au départ → cochée', () => {
      expect(nativeInput(fixture, 'num').checked).toBe(true);
    });

    it("'1' (chaîne) n'est pas 1 (nombre) → décochée", async () => {
      expect(await checkedAfter(host_.num, 'num', '1')).toBe(false);
    });

    it('un clic émet 0 puis 1 (des nombres)', async () => {
      nativeInput(fixture, 'num').click();
      expect(host_.num.value).toBe(0);
      nativeInput(fixture, 'num').click();
      expect(host_.num.value).toBe(1);
    });
  });
});

// =====================================================================================================
// Mini-étape 4.2 : MODE GROUPE. Sans `binary`, chaque case a une `value` et PLUSIEURS cases partagent le même
// contrôle, qui contient le TABLEAU des valeurs cochées. Une case est cochée si sa value est DANS le tableau.
// =====================================================================================================

@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <ui-checkbox value="angular" inputId="w-angular" formControlName="workshops" />
      <ui-checkbox value="rxjs" inputId="w-rxjs" formControlName="workshops" />
      <ui-checkbox value="a11y" inputId="w-a11y" formControlName="workshops" />
    </form>
  `,
})
class GroupHost {
  readonly form = new FormGroup({ workshops: new FormControl<string[] | null>(['rxjs']) });
  get workshops() {
    return this.form.controls.workshops;
  }
}

describe('Checkbox (groupe) — formControlName partagé', () => {
  let fixture: ComponentFixture<GroupHost>;
  let workshops: FormControl<string[] | null>;
  const box = (id: string) => nativeInput(fixture, `w-${id}`);
  const checkedIds = () => ['angular', 'rxjs', 'a11y'].filter((id) => box(id).checked);

  beforeEach(async () => {
    fixture = TestBed.createComponent(GroupHost);
    workshops = fixture.componentInstance.workshops;
    await fixture.whenStable();
  });

  describe('writeValue (tableau → cases)', () => {
    it('coche les cases dont la value est dans le tableau initial', () => {
      expect(checkedIds()).toEqual(['rxjs']);
    });

    it('suit un setValue', async () => {
      workshops.setValue(['angular', 'a11y']);
      await fixture.whenStable();
      expect(checkedIds()).toEqual(['angular', 'a11y']);
    });

    it('null (reset) → aucune case cochée, sans planter', async () => {
      workshops.reset();
      await fixture.whenStable();
      expect(workshops.value).toBeNull();
      expect(checkedIds()).toEqual([]);
    });

    it('pose ui-checkbox-checked sur les seules cases cochées', () => {
      expect(box('rxjs').closest('ui-checkbox')?.classList).toContain('ui-checkbox-checked');
      expect(box('angular').closest('ui-checkbox')?.classList).not.toContain('ui-checkbox-checked');
    });
  });

  describe('clic (cases → tableau)', () => {
    it('cocher AJOUTE la value au tableau', () => {
      box('angular').click();
      expect(workshops.value).toEqual(['rxjs', 'angular']);
    });

    it('décocher RETIRE la value, sans toucher aux autres', async () => {
      workshops.setValue(['angular', 'rxjs', 'a11y']);
      await fixture.whenStable();
      box('rxjs').click();
      expect(workshops.value).toEqual(['angular', 'a11y']);
    });

    // LE piège du mode groupe : chaque case est un value accessor distinct. Quand une case émet, Angular
    // met à jour le contrôle SANS rappeler writeValue sur les autres (emitModelToViewChange: false).
    // Une case qui calcule le nouveau tableau à partir de SA copie locale écraserait donc les autres choix.
    it('cocher deux cases à la suite garde LES DEUX (pas de copie locale périmée)', () => {
      box('angular').click();
      box('a11y').click();
      expect(workshops.value).toEqual(['rxjs', 'angular', 'a11y']);
    });

    it('cocher puis décocher des cases différentes reste cohérent', () => {
      box('angular').click(); // + angular
      box('rxjs').click(); //    - rxjs
      box('a11y').click(); //    + a11y
      expect(workshops.value).toEqual(['angular', 'a11y']);
    });

    it('après un reset (null), cocher crée un nouveau tableau', async () => {
      workshops.reset();
      await fixture.whenStable();
      box('a11y').click();
      expect(workshops.value).toEqual(['a11y']);
    });

    it('émet un NOUVEAU tableau (immuable) : l\'ancien n\'est pas modifié', () => {
      const before = workshops.value;
      box('angular').click();
      expect(workshops.value).not.toBe(before);
      expect(before).toEqual(['rxjs']);
    });
  });

  it('control.disable() désactive toutes les cases du groupe', async () => {
    workshops.disable();
    await fixture.whenStable();
    expect(['angular', 'rxjs', 'a11y'].every((id) => box(id).disabled)).toBe(true);
  });
});

// Des values non textuelles : la comparaison est stricte (===), comme pour trueValue.
@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `
    @for (n of [1, 2, 3]; track n) {
      <ui-checkbox [value]="n" [inputId]="'n' + n" [formControl]="days" />
    }
  `,
})
class NumberGroupHost {
  readonly days = new FormControl<number[]>([2], { nonNullable: true });
}

describe('Checkbox (groupe) — values numériques + [formControl]', () => {
  it('coche selon les nombres, ignore les chaînes, et émet des nombres', async () => {
    const fixture = TestBed.createComponent(NumberGroupHost);
    await fixture.whenStable();
    const box = (n: number) => nativeInput(fixture, `n${n}`);
    expect([1, 2, 3].map((n) => box(n).checked)).toEqual([false, true, false]);

    box(3).click();
    await fixture.whenStable(); // dans une vraie page, un rendu a lieu entre le clic et le setValue suivant
    expect(fixture.componentInstance.days.value).toEqual([2, 3]);

    (fixture.componentInstance.days as unknown as FormControl<unknown>).setValue(['1', '2']);
    await fixture.whenStable();
    expect([1, 2, 3].map((n) => box(n).checked)).toEqual([false, false, false]);
  });
});

// ngModel : chaque case a SON NgModel, mais toutes lisent/écrivent le même signal.
@Component({
  imports: [Checkbox, FormsModule],
  template: `
    <ui-checkbox value="vegan" inputId="d-vegan" [(ngModel)]="diet" />
    <ui-checkbox value="gluten" inputId="d-gluten" [(ngModel)]="diet" />
  `,
})
class NgModelGroupHost {
  readonly diet = signal<string[]>([]);
}

describe('Checkbox (groupe) — ngModel', () => {
  it('cocher deux cases remplit le tableau', async () => {
    const fixture = TestBed.createComponent(NgModelGroupHost);
    await fixture.whenStable();
    nativeInput(fixture, 'd-vegan').click();
    await fixture.whenStable();
    nativeInput(fixture, 'd-gluten').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.diet()).toEqual(['vegan', 'gluten']);
  });
});

// Le navigateur inverse la case native AVANT notre code. Si la valeur est remise en arrière dans le même tick
// (un abonné à valueChanges qui refuse le choix), la case native doit suivre le modèle, pas le clic.
@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `
    <ui-checkbox value="a" inputId="max-a" [formControl]="picks" />
    <ui-checkbox value="b" inputId="max-b" [formControl]="picks" />
    <ui-checkbox value="c" inputId="max-c" [formControl]="picks" />
  `,
})
class MaxTwoHost {
  readonly picks = new FormControl<string[]>(['a', 'b'], { nonNullable: true });
  constructor() {
    // Règle métier : 2 choix maximum → on annule le 3e immédiatement.
    this.picks.valueChanges.subscribe((v) => {
      if (v.length > 2) this.picks.setValue(v.slice(0, 2));
    });
  }
}

describe('Checkbox (groupe) — valeur annulée dans la foulée du clic', () => {
  it('la case native reste décochée si le modèle refuse le choix', async () => {
    const fixture = TestBed.createComponent(MaxTwoHost);
    await fixture.whenStable();
    const c = nativeInput(fixture, 'max-c');

    c.click();
    await fixture.whenStable();

    expect(fixture.componentInstance.picks.value).toEqual(['a', 'b']);
    expect(c.checked).toBe(false);
    expect(c.closest('ui-checkbox')?.classList).not.toContain('ui-checkbox-checked');
  });
});
