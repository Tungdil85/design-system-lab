import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { email, form, FormField, FormRoot, required, submit } from '@angular/forms/signals';
import { InputText } from './inputtext';

// Mini-étape 1 : la directive ne fait que POSER une classe sur le vrai <input>.
// Tout le reste (type, placeholder, [formField]…) reste natif : c'est l'intérêt d'une directive.

@Component({
  imports: [InputText, FormField],
  template: `
    <input uiInputText id="email" type="email" placeholder="Email" autocomplete="email" [formField]="form.email" />
    <input id="plain" />
    <div uiInputText id="not-an-input"></div>
  `,
})
class Host {
  readonly model = signal({ email: 'ada@example.com' });
  readonly form = form(this.model);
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

  it('fonctionne avec [formField] sans aucun contrat à implémenter (<input> natif)', async () => {
    const { fixture, input } = await setup();
    expect(input.value).toBe('ada@example.com');

    input.value = 'grace@example.com';
    input.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.model().email).toBe('grace@example.com');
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

// Invalid AUTOMATIQUE quand le champ porte un [formField] : la directive lit `FormField.state()`, déjà un signal.
// Règle (celle d'Optimus) : rouge si invalide ET touché — pas avant que l'utilisateur soit passé par le champ.
interface Signup {
  name: string;
  email: string;
}

@Component({
  imports: [InputText, FormField, FormRoot],
  template: `
    <form [formRoot]="form">
      <input uiInputText id="name" [formField]="form.name" />
      <input uiInputText id="email" [formField]="form.email" />
      <button type="submit">Envoyer</button>
    </form>
  `,
})
class FormsHost {
  readonly model = signal<Signup>({ name: '', email: '' });
  readonly form = form(
    this.model,
    (f) => {
      required(f.name);
      required(f.email);
      email(f.email);
    },
    { submission: { action: async () => undefined } },
  );
}

describe('InputText — état invalid automatique ([formField])', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(FormsHost);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const get = (id: string) => el.querySelector(`#${id}`) as HTMLInputElement;
    const isRed = (id: string) => get(id).classList.contains('ui-invalid') && get(id).getAttribute('aria-invalid') === 'true';
    const type = async (id: string, value: string) => {
      get(id).value = value;
      get(id).dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return { fixture, host: fixture.componentInstance, get, isRed, type };
  };

  it("n'est pas rouge à l'ouverture, même invalide (pas encore touché)", async () => {
    const { host, isRed } = await setup();
    expect(host.form.name().invalid()).toBe(true);
    expect(isRed('name')).toBe(false);
  });

  it("devient rouge quand l'utilisateur quitte le champ vide (blur → touched)", async () => {
    const { fixture, get, isRed } = await setup();
    get('name').dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(isRed('name')).toBe(true);
  });

  it('redevient normal dès que la saisie rend le champ valide', async () => {
    const { fixture, get, isRed, type } = await setup();
    get('name').dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    await type('name', 'Ada');
    expect(isRed('name')).toBe(false);
  });

  it('réagit à markAsTouched() venant du code (ex. clic sur « Suivant »)', async () => {
    const { fixture, host, isRed } = await setup();
    host.form().markAsTouched();
    await fixture.whenStable();
    expect(isRed('name')).toBe(true);
    expect(isRed('email')).toBe(true);
  });

  it('suit la règle de format (email) et le modèle modifié par le code', async () => {
    const { fixture, host, get, isRed, type } = await setup();
    await type('email', 'pas-un-email');
    get('email').dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(isRed('email')).toBe(true);

    host.model.update((m) => ({ ...m, email: 'ada@example.com' }));
    await fixture.whenStable();
    expect(isRed('email')).toBe(false);
  });

  it('devient rouge après soumission : submit() marque tout le formulaire comme touché', async () => {
    const { fixture, host, isRed } = await setup();
    await submit(host.form);
    await fixture.whenStable();
    expect(isRed('name')).toBe(true);
  });

  // Pas de cas « invalid forcé » : Angular REFUSE `invalid` posé à la main sur un élément qui porte
  // [formField] (erreur de compilation NG8022) — l'état invalide vient du champ, nulle part ailleurs.

  it('sans [formField] : pas d\'erreur, rien en rouge', async () => {
    const fixture = TestBed.createComponent(OptionsHost);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('#field')?.hasAttribute('aria-invalid')).toBe(false);
  });
});
