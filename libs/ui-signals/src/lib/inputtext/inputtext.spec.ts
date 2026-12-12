import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputText } from './inputtext';

// Mini-étape 1 : la directive ne fait que POSER une classe sur le vrai <input>.
// Tout le reste (type, placeholder, formControl…) reste natif : c'est l'intérêt d'une directive.

@Component({
  imports: [InputText, ReactiveFormsModule],
  template: `
    <input uiInputText id="email" type="email" placeholder="Email" autocomplete="email" [formControl]="email" />
    <input id="plain" />
    <div uiInputText id="not-an-input"></div>
  `,
})
class Host {
  readonly email = new FormControl('ada@example.com', { nonNullable: true });
}

describe('InputText', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    return { fixture, input: el.querySelector('#email') as HTMLInputElement, el };
  };

  it('pose la classe ui-inputtext sur le <input>', async () => {
    const { input } = await setup();
    expect(input.classList).toContain('ui-inputtext');
  });

  it("ne touche pas un <input> sans l'attribut uiInputText", async () => {
    const { el } = await setup();
    expect(el.querySelector('#plain')?.classList).not.toContain('ui-inputtext');
  });

  it("ne s'applique qu'aux <input> (sélecteur input[uiInputText])", async () => {
    const { el } = await setup();
    expect(el.querySelector('#not-an-input')?.classList).not.toContain('ui-inputtext');
  });

  it('garde les attributs natifs tels quels (pas de recopie à faire, contrairement à ui-button)', async () => {
    const { input } = await setup();
    expect(input.type).toBe('email');
    expect(input.placeholder).toBe('Email');
    expect(input.getAttribute('autocomplete')).toBe('email');
  });

  it('fonctionne avec formControl sans ControlValueAccessor maison', async () => {
    const { fixture, input } = await setup();
    expect(input.value).toBe('ada@example.com');

    input.value = 'grace@example.com';
    input.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.email.value).toBe('grace@example.com');
  });
});

// Mini-étape 2 : uiSize, fluid, invalid.
// `uiSize` et pas `size` : `size` est DÉJÀ un attribut natif de <input> (largeur en caractères).
@Component({
  imports: [InputText],
  template: `
    <input uiInputText id="field" [uiSize]="size()" [fluid]="fluid()" [invalid]="invalid()" />
    <input uiInputText id="bare-fluid" fluid invalid />
  `,
})
class OptionsHost {
  readonly size = signal<'small' | 'large' | undefined>(undefined);
  readonly fluid = signal(false);
  readonly invalid = signal(false);
}

describe('InputText — options', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(OptionsHost);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const field = el.querySelector('#field') as HTMLInputElement;
    const update = async (fn: (host: OptionsHost) => void) => {
      fn(fixture.componentInstance);
      await fixture.whenStable();
    };
    return { el, field, update };
  };

  it("n'ajoute aucune classe d'option par défaut", async () => {
    const { field } = await setup();
    expect(field.className).toBe('ui-inputtext');
    expect(field.hasAttribute('aria-invalid')).toBe(false);
  });

  describe('uiSize', () => {
    it.each([
      ['small', 'ui-inputtext-sm'],
      ['large', 'ui-inputtext-lg'],
    ] as const)('%s → %s', async (size, cls) => {
      const { field, update } = await setup();
      await update((h) => h.size.set(size));
      expect(field.classList).toContain(cls);
    });

    it("ne touche pas l'attribut natif size de l'<input>", async () => {
      const { field, update } = await setup();
      await update((h) => h.size.set('small'));
      expect(field.hasAttribute('size')).toBe(false);
    });
  });

  describe('fluid', () => {
    it('ajoute ui-inputtext-fluid (pleine largeur)', async () => {
      const { field, update } = await setup();
      await update((h) => h.fluid.set(true));
      expect(field.classList).toContain('ui-inputtext-fluid');
    });
  });

  describe('invalid', () => {
    it('ajoute la classe ui-invalid ET aria-invalid="true"', async () => {
      const { field, update } = await setup();
      await update((h) => h.invalid.set(true));
      expect(field.classList).toContain('ui-invalid');
      expect(field.getAttribute('aria-invalid')).toBe('true');
    });

    it('retire aria-invalid quand le champ redevient valide (absent, pas "false")', async () => {
      const { field, update } = await setup();
      await update((h) => h.invalid.set(true));
      await update((h) => h.invalid.set(false));
      expect(field.classList).not.toContain('ui-invalid');
      expect(field.hasAttribute('aria-invalid')).toBe(false);
    });
  });

  it('accepte fluid et invalid en attributs nus (booleanAttribute)', async () => {
    const { el } = await setup();
    const bare = el.querySelector('#bare-fluid') as HTMLInputElement;
    expect(bare.classList).toContain('ui-inputtext-fluid');
    expect(bare.classList).toContain('ui-invalid');
  });
});

// Mini-étape 3 : invalid AUTOMATIQUE quand le champ porte un formControl / formControlName.
// Règle (celle d'Optimus) : rouge si `control.invalid && control.touched` — pas avant que l'utilisateur
// soit passé par le champ, sinon un formulaire vide s'afficherait tout rouge dès l'ouverture.
@Component({
  imports: [InputText, ReactiveFormsModule],
  template: `
    <input uiInputText id="standalone" [formControl]="standalone" />
    <form [formGroup]="form" (ngSubmit)="(null)">
      <input uiInputText id="named" formControlName="email" />
      <button type="submit">Envoyer</button>
    </form>
    <input uiInputText id="forced" [formControl]="valid" invalid />
  `,
})
class FormsHost {
  readonly standalone = new FormControl('', { nonNullable: true, validators: Validators.required });
  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
  });
  readonly valid = new FormControl('ok', { nonNullable: true });
}

describe('InputText — état invalid automatique (NgControl)', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(FormsHost);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const get = (id: string) => el.querySelector(`#${id}`) as HTMLInputElement;
    const isRed = (id: string) => get(id).classList.contains('ui-invalid') && get(id).getAttribute('aria-invalid') === 'true';
    return { fixture, host: fixture.componentInstance, get, isRed };
  };

  it("n'est pas rouge à l'ouverture, même invalide (pas encore touché)", async () => {
    const { host, isRed } = await setup();
    expect(host.standalone.invalid).toBe(true);
    expect(isRed('standalone')).toBe(false);
  });

  it("devient rouge quand l'utilisateur quitte le champ vide (blur → touched)", async () => {
    const { fixture, get, isRed } = await setup();
    get('standalone').dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(isRed('standalone')).toBe(true);
  });

  it('redevient normal dès que la saisie rend le champ valide', async () => {
    const { fixture, get, isRed } = await setup();
    get('standalone').dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    get('standalone').value = 'Ada';
    get('standalone').dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(isRed('standalone')).toBe(false);
  });

  it('réagit à markAllAsTouched() venant du code (ex. clic sur « Suivant »)', async () => {
    const { fixture, host, isRed } = await setup();
    host.form.markAllAsTouched();
    await fixture.whenStable();
    expect(isRed('named')).toBe(true);
  });

  it('marche aussi avec formControlName (le contrôle est résolu plus tard que formControl)', async () => {
    const { fixture, host, get, isRed } = await setup();
    get('named').value = 'pas-un-email';
    get('named').dispatchEvent(new Event('input'));
    get('named').dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(isRed('named')).toBe(true);

    host.form.controls.email.setValue('ada@example.com');
    await fixture.whenStable();
    expect(isRed('named')).toBe(false);
  });

  it('devient rouge après soumission du formulaire, même jamais touché (comme ui-field-error)', async () => {
    const { fixture, host, isRed } = await setup();
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await fixture.whenStable();
    expect(host.form.controls.email.touched).toBe(false);
    expect(isRed('named')).toBe(true);
  });

  it("l'input invalid explicite garde la main, même si le contrôle est valide", async () => {
    const { isRed } = await setup();
    expect(isRed('forced')).toBe(true);
  });
});
