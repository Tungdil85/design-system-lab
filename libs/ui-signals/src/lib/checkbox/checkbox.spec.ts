import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { disabled, form, FormField, required } from '@angular/forms/signals';
import { ICONS } from '@dsl/ui';
import { Checkbox } from './checkbox';

// ui-checkbox version Signal Forms : FormCheckboxControl (checked = model<boolean>()).
// Plus de ControlValueAccessor, plus de mode groupe, plus de trueValue / falseValue : la valeur est un boolean.

const nativeInput = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`) as HTMLInputElement;
const host = (fixture: ComponentFixture<unknown>, id: string) =>
  nativeInput(fixture, id).closest('ui-checkbox') as HTMLElement;

interface Consent {
  cgu: boolean;
  newsletter: boolean;
  locked: boolean;
}

@Component({
  imports: [Checkbox, FormField],
  template: `
    <ui-checkbox inputId="cgu" [formField]="form.cgu" />
    <label for="cgu">J'accepte les CGU</label>

    <ui-checkbox inputId="news" [formField]="form.newsletter" />
    <ui-checkbox inputId="locked" [formField]="form.locked" />
  `,
})
class SignalFormHost {
  readonly model = signal<Consent>({ cgu: false, newsletter: true, locked: false });
  readonly lockAll = signal(false);
  readonly form = form(this.model, (f) => {
    required(f.cgu, { message: 'Vous devez accepter les CGU.' });
    disabled(f.locked, { when: () => this.lockAll() });
  });
}

describe('Checkbox — rendu', () => {
  let fixture: ComponentFixture<SignalFormHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(SignalFormHost);
    await fixture.whenStable();
  });

  it('rend un vrai <input type="checkbox"> avec l\'id demandé (inputId)', () => {
    const input = nativeInput(fixture, 'cgu');
    expect(input.type).toBe('checkbox');
    expect(input.classList).toContain('ui-checkbox-input');
  });

  it("pose la classe ui-checkbox sur l'hôte", () => {
    expect(host(fixture, 'cgu').classList).toContain('ui-checkbox');
  });

  it('le <label for> nomme la case (nom accessible)', () => {
    expect(nativeInput(fixture, 'cgu').labels?.[0]?.textContent).toBe("J'accepte les CGU");
  });

  it("dessine une case décorative, cachée aux lecteurs d'écran", () => {
    const box = host(fixture, 'cgu').querySelector('.ui-checkbox-box');
    expect(box?.getAttribute('aria-hidden')).toBe('true');
  });

  it("n'affiche l'icône check que si la case est cochée", async () => {
    const icon = () => host(fixture, 'cgu').querySelector('svg.ui-checkbox-icon path');
    expect(icon()).toBeNull();

    fixture.componentInstance.form.cgu().value.set(true);
    await fixture.whenStable();
    expect(icon()?.getAttribute('d')).toBe(ICONS.check);
  });
});

describe('Checkbox — [formField] (FormCheckboxControl)', () => {
  let fixture: ComponentFixture<SignalFormHost>;
  let hostCmp: SignalFormHost;

  beforeEach(async () => {
    fixture = TestBed.createComponent(SignalFormHost);
    hostCmp = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('modèle → case', () => {
    it('reflète la valeur initiale du modèle', () => {
      expect(nativeInput(fixture, 'cgu').checked).toBe(false);
      expect(nativeInput(fixture, 'news').checked).toBe(true);
    });

    it('suit le signal du modèle (le formulaire décore le signal)', async () => {
      hostCmp.model.update((m) => ({ ...m, cgu: true }));
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').checked).toBe(true);
      expect(host(fixture, 'cgu').classList).toContain('ui-checkbox-checked');

      hostCmp.model.update((m) => ({ ...m, cgu: false }));
      await fixture.whenStable();
      expect(nativeInput(fixture, 'cgu').checked).toBe(false);
      expect(host(fixture, 'cgu').classList).not.toContain('ui-checkbox-checked');
    });
  });

  describe('case → modèle', () => {
    it('un clic coche puis décoche, et écrit un boolean dans le modèle', async () => {
      nativeInput(fixture, 'cgu').click();
      await fixture.whenStable();
      expect(hostCmp.model().cgu).toBe(true);
      expect(host(fixture, 'cgu').classList).toContain('ui-checkbox-checked');

      nativeInput(fixture, 'cgu').click();
      await fixture.whenStable();
      expect(hostCmp.model().cgu).toBe(false);
    });

    it('un clic sur le <label for> coche aussi la case', async () => {
      ((fixture.nativeElement as HTMLElement).querySelector('label[for="cgu"]') as HTMLLabelElement).click();
      await fixture.whenStable();
      expect(hostCmp.model().cgu).toBe(true);
    });

    it('ne touche pas aux autres champs du modèle', async () => {
      nativeInput(fixture, 'news').click();
      await fixture.whenStable();
      expect(hostCmp.model()).toEqual({ cgu: false, newsletter: false, locked: false });
    });
  });

  describe('touched (output touch)', () => {
    it('passe le champ à touched quand on quitte la case (blur)', async () => {
      expect(hostCmp.form.cgu().touched()).toBe(false);
      nativeInput(fixture, 'cgu').dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(hostCmp.form.cgu().touched()).toBe(true);
    });
  });

  describe('disabled (règle du schéma)', () => {
    it('disabled() du schéma désactive la case native et grise le composant', async () => {
      hostCmp.lockAll.set(true);
      await fixture.whenStable();
      expect(nativeInput(fixture, 'locked').disabled).toBe(true);
      expect(host(fixture, 'locked').classList).toContain('ui-checkbox-disabled');

      hostCmp.lockAll.set(false);
      await fixture.whenStable();
      expect(nativeInput(fixture, 'locked').disabled).toBe(false);
      expect(host(fixture, 'locked').classList).not.toContain('ui-checkbox-disabled');
    });
  });

  describe('invalid / required (lus automatiquement)', () => {
    it('required(f.cgu) : false compte comme vide → champ invalide', () => {
      expect(hostCmp.form.cgu().invalid()).toBe(true);
      expect(hostCmp.form.cgu().errors()[0]?.kind).toBe('required');
    });

    it('pose aria-required="true" sur la case native quand le champ est requis', () => {
      expect(nativeInput(fixture, 'cgu').getAttribute('aria-required')).toBe('true');
      expect(nativeInput(fixture, 'news').hasAttribute('aria-required')).toBe(false);
    });

    it("n'affiche PAS l'erreur tant que la case n'a pas été touchée", () => {
      expect(host(fixture, 'cgu').classList).not.toContain('ui-invalid');
      expect(nativeInput(fixture, 'cgu').hasAttribute('aria-invalid')).toBe(false);
    });

    it("affiche l'erreur après le blur, puis la retire une fois la case cochée", async () => {
      nativeInput(fixture, 'cgu').dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(host(fixture, 'cgu').classList).toContain('ui-invalid');
      expect(nativeInput(fixture, 'cgu').getAttribute('aria-invalid')).toBe('true');

      nativeInput(fixture, 'cgu').click();
      await fixture.whenStable();
      expect(host(fixture, 'cgu').classList).not.toContain('ui-invalid');
      expect(nativeInput(fixture, 'cgu').hasAttribute('aria-invalid')).toBe(false);
    });

    it("affiche l'erreur quand tout le formulaire est marqué touched (comme après un submit)", async () => {
      hostCmp.form().markAsTouched();
      await fixture.whenStable();
      expect(host(fixture, 'cgu').classList).toContain('ui-invalid');
    });
  });

  describe('focus()', () => {
    it('focusBoundControl() met le focus sur la case native (pas sur l\'hôte)', async () => {
      hostCmp.form.cgu().focusBoundControl();
      await fixture.whenStable();
      expect(document.activeElement).toBe(nativeInput(fixture, 'cgu'));
    });
  });
});

// Sans formulaire : [(checked)] et les inputs posés à la main.
@Component({
  imports: [Checkbox],
  template: `
    <ui-checkbox inputId="free" [(checked)]="accepted" />
    <ui-checkbox inputId="off" disabled />
    <ui-checkbox inputId="bad" [invalid]="invalid()" />
  `,
})
class StandaloneHost {
  readonly accepted = signal(true);
  readonly invalid = signal(true);
}

describe('Checkbox — sans formulaire', () => {
  let fixture: ComponentFixture<StandaloneHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(StandaloneHost);
    await fixture.whenStable();
  });

  it('[(checked)] lit et écrit un signal', async () => {
    expect(nativeInput(fixture, 'free').checked).toBe(true);
    nativeInput(fixture, 'free').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.accepted()).toBe(false);
  });

  it('disabled (attribut nu) désactive la case', () => {
    expect(nativeInput(fixture, 'off').disabled).toBe(true);
    expect(host(fixture, 'off').classList).toContain('ui-checkbox-disabled');
  });

  it('[invalid] posé à la main s\'affiche tout de suite (touched vaut true par défaut), et se retire', async () => {
    expect(host(fixture, 'bad').classList).toContain('ui-invalid');
    expect(nativeInput(fixture, 'bad').getAttribute('aria-invalid')).toBe('true');

    fixture.componentInstance.invalid.set(false);
    await fixture.whenStable();
    expect(host(fixture, 'bad').classList).not.toContain('ui-invalid');
    expect(nativeInput(fixture, 'bad').hasAttribute('aria-invalid')).toBe(false);
  });
});
