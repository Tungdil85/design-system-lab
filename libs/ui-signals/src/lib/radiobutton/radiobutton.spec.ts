import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { disabled, form, FormField, required } from '@angular/forms/signals';
import { RadioButton } from './radiobutton';

// ui-radiobutton version Signal Forms : FormValueControl. `value` = la valeur du CHAMP, `option` = celle du bouton.

type Ticket = 'standard' | 'vip' | 'student';

interface Order {
  ticket: Ticket | null;
  size: number | null;
}

const radio = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`) as HTMLInputElement;
const host = (fixture: ComponentFixture<unknown>, id: string) =>
  radio(fixture, id).closest('ui-radiobutton') as HTMLElement;

@Component({
  imports: [RadioButton, FormField],
  template: `
    <fieldset>
      <legend>Billet</legend>
      @for (t of tickets; track t) {
        <ui-radiobutton [formField]="form.ticket" [option]="t" [inputId]="'t-' + t" />
        <label [for]="'t-' + t">{{ t }}</label>
      }
    </fieldset>
    @for (n of [1, 2, 3]; track n) {
      <ui-radiobutton [formField]="form.size" [option]="n" [inputId]="'s-' + n" />
    }
  `,
})
class GroupHost {
  readonly tickets: Ticket[] = ['standard', 'vip', 'student'];
  readonly model = signal<Order>({ ticket: null, size: 2 });
  readonly locked = signal(false);
  readonly form = form(this.model, (f) => {
    required(f.ticket, { message: 'Choisissez un billet.' });
    disabled(f.ticket, { when: () => this.locked() });
  });
}

describe('RadioButton (Signal Forms)', () => {
  let fixture: ComponentFixture<GroupHost>;
  let cmp: GroupHost;
  const checkedTickets = () => cmp.tickets.filter((t) => radio(fixture, `t-${t}`).checked);

  beforeEach(async () => {
    fixture = TestBed.createComponent(GroupHost);
    cmp = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('rendu', () => {
    it('rend de vrais <input type="radio">, nommés par leur <label for>', () => {
      expect(radio(fixture, 't-vip').type).toBe('radio');
      expect(radio(fixture, 't-vip').labels?.[0]?.textContent).toBe('vip');
      expect(host(fixture, 't-vip').classList).toContain('ui-radiobutton');
    });

    it('tous les boutons d\'un champ partagent le MÊME name natif, fourni par [formField]', () => {
      const names = cmp.tickets.map((t) => radio(fixture, `t-${t}`).name);
      expect(names[0]).toBeTruthy();
      expect(new Set(names).size).toBe(1);
      expect(radio(fixture, 's-1').name).not.toBe(names[0]);
    });
  });

  describe('modèle → boutons', () => {
    it('aucun coché quand la valeur est null', () => {
      expect(checkedTickets()).toEqual([]);
    });

    it('coche le bouton dont option === valeur (comparaison stricte, nombres compris)', async () => {
      expect(radio(fixture, 's-2').checked).toBe(true);
      cmp.model.update((m) => ({ ...m, ticket: 'vip' }));
      await fixture.whenStable();
      expect(checkedTickets()).toEqual(['vip']);
      expect(host(fixture, 't-vip').classList).toContain('ui-radiobutton-checked');
    });
  });

  describe('boutons → modèle', () => {
    it('un clic écrit l\'option du bouton dans le champ', async () => {
      radio(fixture, 't-student').click();
      await fixture.whenStable();
      expect(cmp.model().ticket).toBe('student');
    });

    it('choisir un autre bouton décoche le précédent (plus besoin de registre)', async () => {
      radio(fixture, 't-vip').click();
      await fixture.whenStable();
      radio(fixture, 't-standard').click();
      await fixture.whenStable();
      expect(cmp.model().ticket).toBe('standard');
      expect(checkedTickets()).toEqual(['standard']);
      expect(host(fixture, 't-vip').classList).not.toContain('ui-radiobutton-checked');
    });

    it('les nombres restent des nombres', async () => {
      radio(fixture, 's-3').click();
      await fixture.whenStable();
      expect(cmp.model().size).toBe(3);
    });
  });

  describe('état du champ (lu automatiquement)', () => {
    it('blur → champ touched, puis erreur affichée sur chaque bouton', async () => {
      expect(host(fixture, 't-vip').classList).not.toContain('ui-invalid');
      radio(fixture, 't-vip').dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(cmp.form.ticket().touched()).toBe(true);
      expect(host(fixture, 't-vip').classList).toContain('ui-invalid');
      expect(radio(fixture, 't-standard').getAttribute('aria-invalid')).toBe('true');
    });

    it('aria-required sur les boutons d\'un champ requis seulement', () => {
      expect(radio(fixture, 't-vip').getAttribute('aria-required')).toBe('true');
      expect(radio(fixture, 's-1').hasAttribute('aria-required')).toBe(false);
    });

    it('disabled() du schéma désactive tous les boutons du champ', async () => {
      cmp.locked.set(true);
      await fixture.whenStable();
      expect(cmp.tickets.every((t) => radio(fixture, `t-${t}`).disabled)).toBe(true);
      expect(host(fixture, 't-vip').classList).toContain('ui-radiobutton-disabled');
      expect(radio(fixture, 's-1').disabled).toBe(false);
    });

    it('focusBoundControl() met le focus sur un bouton natif du groupe', async () => {
      cmp.form.ticket().focusBoundControl();
      await fixture.whenStable();
      expect((document.activeElement as HTMLElement | null)?.classList).toContain('ui-radiobutton-input');
    });
  });
});

@Component({
  imports: [RadioButton],
  template: `
    <ui-radiobutton inputId="a" name="free" option="a" [(value)]="choice" />
    <ui-radiobutton inputId="b" name="free" option="b" [(value)]="choice" />
    <ui-radiobutton inputId="off" option="x" disabled />
    <ui-radiobutton inputId="bad" option="y" invalid />
  `,
})
class StandaloneHost {
  readonly choice = signal<string | null>('a');
}

describe('RadioButton — sans formulaire', () => {
  it('[(value)] partagé par plusieurs boutons', async () => {
    const fixture = TestBed.createComponent(StandaloneHost);
    await fixture.whenStable();
    expect(radio(fixture, 'a').checked).toBe(true);
    expect(radio(fixture, 'a').name).toBe('free');

    radio(fixture, 'b').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.choice()).toBe('b');
    expect(radio(fixture, 'a').checked).toBe(false);
  });

  it('disabled et invalid posés à la main', async () => {
    const fixture = TestBed.createComponent(StandaloneHost);
    await fixture.whenStable();
    expect(radio(fixture, 'off').disabled).toBe(true);
    expect(host(fixture, 'bad').classList).toContain('ui-invalid');
  });
});
