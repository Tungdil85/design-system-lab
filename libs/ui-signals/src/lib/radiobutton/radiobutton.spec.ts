import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RadioButton } from './radiobutton';

// Mini-étape 4.3 : ui-radiobutton. Plusieurs boutons partagent un contrôle ; chacun a sa `value`.
// Critères : formControlName, [formControl] ET ngModel ; control.disable() grise ; touched au blur.

const nativeInput = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`) as HTMLInputElement;
const host = (fixture: ComponentFixture<unknown>, id: string) =>
  nativeInput(fixture, id).closest('ui-radiobutton') as HTMLElement;

const TICKETS = ['standard', 'vip', 'student'] as const;

@Component({
  imports: [RadioButton, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      @for (ticket of tickets; track ticket) {
        <ui-radiobutton name="ticket" [value]="ticket" [inputId]="'t-' + ticket" formControlName="ticket" />
        <label [for]="'t-' + ticket">{{ ticket }}</label>
      }
    </form>
  `,
})
class GroupHost {
  readonly tickets = TICKETS;
  readonly form = new FormGroup({ ticket: new FormControl<string | null>('standard') });
  get ticket() {
    return this.form.controls.ticket;
  }
}

describe('RadioButton — rendu', () => {
  let fixture: ComponentFixture<GroupHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(GroupHost);
    await fixture.whenStable();
  });

  it('rend un vrai <input type="radio"> avec id et name', () => {
    const input = nativeInput(fixture, 't-vip');
    expect(input.type).toBe('radio');
    expect(input.name).toBe('ticket');
    expect(input.classList).toContain('ui-radiobutton-input');
  });

  it("pose la classe ui-radiobutton sur l'hôte", () => {
    expect(host(fixture, 't-vip').classList).toContain('ui-radiobutton');
  });

  it('le <label for> nomme le bouton', () => {
    expect(nativeInput(fixture, 't-vip').labels?.[0]?.textContent).toBe('vip');
  });

  it("dessine un rond décoratif, caché aux lecteurs d'écran", () => {
    const box = host(fixture, 't-vip').querySelector('.ui-radiobutton-box');
    expect(box?.getAttribute('aria-hidden')).toBe('true');
    expect(box?.querySelector('.ui-radiobutton-icon')).toBeTruthy();
  });

  it("sans name ni inputId : pas d'attribut vide ni « undefined »", async () => {
    @Component({ imports: [RadioButton], template: `<ui-radiobutton value="x" />` })
    class Bare {}
    const bare = TestBed.createComponent(Bare);
    await bare.whenStable();
    const input = (bare.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    expect(input.hasAttribute('id')).toBe(false);
    expect(input.hasAttribute('name')).toBe(false);
  });
});

describe('RadioButton — groupe (formControlName)', () => {
  let fixture: ComponentFixture<GroupHost>;
  let ticket: FormControl<string | null>;
  const radio = (t: string) => nativeInput(fixture, `t-${t}`);
  const checkedNative = () => TICKETS.filter((t) => radio(t).checked);
  const checkedHosts = () => TICKETS.filter((t) => host(fixture, `t-${t}`).classList.contains('ui-radiobutton-checked'));

  beforeEach(async () => {
    fixture = TestBed.createComponent(GroupHost);
    ticket = fixture.componentInstance.ticket;
    await fixture.whenStable();
  });

  describe('writeValue (contrôle → boutons)', () => {
    it('coche le bouton dont la value est la valeur initiale', () => {
      expect(checkedNative()).toEqual(['standard']);
      expect(checkedHosts()).toEqual(['standard']);
    });

    it('suit un setValue', async () => {
      ticket.setValue('student');
      await fixture.whenStable();
      expect(checkedNative()).toEqual(['student']);
      expect(checkedHosts()).toEqual(['student']);
    });

    it('null (reset) → aucun bouton coché', async () => {
      ticket.reset(null);
      await fixture.whenStable();
      expect(checkedNative()).toEqual([]);
      expect(checkedHosts()).toEqual([]);
    });
  });

  describe('clic (bouton → contrôle)', () => {
    it('choisir un bouton émet SA value', () => {
      radio('vip').click();
      expect(ticket.value).toBe('vip');
    });

    it('cliquer sur le label choisit aussi le bouton', () => {
      radio('vip').labels?.[0]?.click();
      expect(ticket.value).toBe('vip');
    });

    // LE piège : Angular ne rappelle pas writeValue sur les AUTRES boutons quand l'un émet.
    // Sans registre, « standard » garderait son état « coché » : deux ronds pleins à l'écran.
    it("l'ancien bouton se DÉCOCHE visuellement (un seul rond plein)", async () => {
      radio('vip').click();
      await fixture.whenStable();
      expect(checkedHosts()).toEqual(['vip']);
      expect(checkedNative()).toEqual(['vip']);
    });

    it('plusieurs changements de suite restent cohérents', async () => {
      radio('vip').click();
      radio('student').click();
      radio('standard').click();
      await fixture.whenStable();
      expect(ticket.value).toBe('standard');
      expect(checkedHosts()).toEqual(['standard']);
    });

    it('marque le contrôle dirty', () => {
      radio('vip').click();
      expect(ticket.dirty).toBe(true);
    });
  });

  it('blur → touched', () => {
    expect(ticket.touched).toBe(false);
    radio('vip').dispatchEvent(new Event('blur'));
    expect(ticket.touched).toBe(true);
  });

  it('control.disable() désactive et grise tous les boutons', async () => {
    ticket.disable();
    await fixture.whenStable();
    expect(TICKETS.every((t) => radio(t).disabled)).toBe(true);
    expect(TICKETS.every((t) => host(fixture, `t-${t}`).classList.contains('ui-radiobutton-disabled'))).toBe(true);

    ticket.enable();
    await fixture.whenStable();
    expect(TICKETS.some((t) => radio(t).disabled)).toBe(false);
  });
});

// Deux formulaires IDENTIQUES sur la même page (même name="ticket") : le registre compare le contrôle,
// pas le name, donc choisir dans l'un ne touche pas à l'autre.
@Component({
  imports: [RadioButton, ReactiveFormsModule],
  template: `
    <ui-radiobutton value="a" inputId="one-a" [formControl]="one" />
    <ui-radiobutton value="b" inputId="one-b" [formControl]="one" />
    <ui-radiobutton value="a" inputId="two-a" [formControl]="two" />
    <ui-radiobutton value="b" inputId="two-b" [formControl]="two" />
  `,
})
class TwoGroupsHost {
  readonly one = new FormControl('a');
  readonly two = new FormControl('a');
}

describe('RadioButton — deux groupes indépendants ([formControl])', () => {
  it('choisir dans un groupe ne modifie pas l\'autre', async () => {
    const fixture = TestBed.createComponent(TwoGroupsHost);
    await fixture.whenStable();
    nativeInput(fixture, 'one-b').click();
    await fixture.whenStable();

    expect(fixture.componentInstance.one.value).toBe('b');
    expect(fixture.componentInstance.two.value).toBe('a');
    const checked = (id: string) => host(fixture, id).classList.contains('ui-radiobutton-checked');
    expect([checked('one-a'), checked('one-b'), checked('two-a'), checked('two-b')]).toEqual([false, true, true, false]);
  });
});

// Values non textuelles : comparaison stricte (===).
@Component({
  imports: [RadioButton, ReactiveFormsModule],
  template: `
    @for (n of [1, 2, 3]; track n) {
      <ui-radiobutton name="qty" [value]="n" [inputId]="'q' + n" [formControl]="qty" />
    }
  `,
})
class NumberHost {
  readonly qty = new FormControl<unknown>(2);
}

describe('RadioButton — values numériques', () => {
  it('compare strictement et émet des nombres', async () => {
    const fixture = TestBed.createComponent(NumberHost);
    await fixture.whenStable();
    const radio = (n: number) => nativeInput(fixture, `q${n}`);
    expect([1, 2, 3].map((n) => radio(n).checked)).toEqual([false, true, false]);

    radio(3).click();
    await fixture.whenStable(); // dans une vraie page, un rendu a lieu entre le clic et le setValue suivant
    expect(fixture.componentInstance.qty.value).toBe(3);

    fixture.componentInstance.qty.setValue('1');
    await fixture.whenStable();
    expect([1, 2, 3].map((n) => radio(n).checked)).toEqual([false, false, false]);
  });
});

// ngModel : chaque bouton a SON NgModel, tous liés au même signal.
@Component({
  imports: [RadioButton, FormsModule],
  template: `
    <ui-radiobutton name="size" value="S" inputId="s" [(ngModel)]="size" />
    <ui-radiobutton name="size" value="M" inputId="m" [(ngModel)]="size" />
    <ui-radiobutton name="size" value="L" inputId="l" [(ngModel)]="size" />
  `,
})
class NgModelHost {
  readonly size = signal('M');
}

describe('RadioButton — ngModel', () => {
  it('lit et écrit la valeur, un seul bouton coché', async () => {
    const fixture = TestBed.createComponent(NgModelHost);
    await fixture.whenStable();
    expect(nativeInput(fixture, 'm').checked).toBe(true);

    nativeInput(fixture, 'l').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.size()).toBe('L');
    const checked = ['s', 'm', 'l'].filter((id) => host(fixture, id).classList.contains('ui-radiobutton-checked'));
    expect(checked).toEqual(['l']);
  });
});

// Valeur refusée dans la foulée du clic : le bouton natif doit suivre le modèle, pas le clic.
@Component({
  imports: [RadioButton, ReactiveFormsModule],
  template: `
    <ui-radiobutton name="plan" value="free" inputId="p-free" [formControl]="plan" />
    <ui-radiobutton name="plan" value="pro" inputId="p-pro" [formControl]="plan" />
  `,
})
class RefuseHost {
  readonly plan = new FormControl('free');
  constructor() {
    this.plan.valueChanges.subscribe((v) => {
      if (v === 'pro') this.plan.setValue('free');
    });
  }
}

describe('RadioButton — valeur refusée dans la foulée', () => {
  it('le bouton natif cliqué ne reste pas coché', async () => {
    const fixture = TestBed.createComponent(RefuseHost);
    await fixture.whenStable();
    nativeInput(fixture, 'p-pro').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.plan.value).toBe('free');
    expect(nativeInput(fixture, 'p-pro').checked).toBe(false);
    expect(host(fixture, 'p-pro').classList).not.toContain('ui-radiobutton-checked');
  });
});

// Sans formulaire : les inputs disabled / invalid.
@Component({
  imports: [RadioButton],
  template: `
    <ui-radiobutton value="x" inputId="off" disabled />
    <ui-radiobutton value="y" inputId="bad" [invalid]="invalid()" />
  `,
})
class InputsHost {
  readonly invalid = signal(true);
}

describe('RadioButton — inputs disabled / invalid', () => {
  it('disabled (attribut nu) désactive le bouton', async () => {
    const fixture = TestBed.createComponent(InputsHost);
    await fixture.whenStable();
    expect(nativeInput(fixture, 'off').disabled).toBe(true);
    expect(host(fixture, 'off').classList).toContain('ui-radiobutton-disabled');
  });

  it('[invalid] pose ui-invalid + aria-invalid, et les retire', async () => {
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
