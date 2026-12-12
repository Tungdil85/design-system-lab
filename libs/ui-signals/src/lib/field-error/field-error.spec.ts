import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { email, form, FormField, FormRoot, minLength, required, validate } from '@angular/forms/signals';
import { FALLBACK_ERROR_MESSAGE, provideErrorMessages } from '@dsl/ui';
import { FieldError } from './field-error';

interface Account {
  email: string;
  password: string;
  nickname: string;
}

@Component({
  imports: [FieldError, FormField, FormRoot],
  template: `
    <form [formRoot]="form">
      <input id="email" [formField]="form.email" aria-describedby="email-error" />
      <ui-field-error id="email-error" [field]="form.email" />
      <input id="password" [formField]="form.password" />
      <ui-field-error id="password-error" [field]="form.password" />
      <input id="nickname" [formField]="form.nickname" />
      <ui-field-error id="nickname-error" [field]="form.nickname" />
      <button type="submit">Envoyer</button>
    </form>
  `,
})
class Host {
  readonly model = signal<Account>({ email: '', password: '', nickname: 'ok' });
  readonly form = form(
    this.model,
    (f) => {
      required(f.email); // sans message : le dictionnaire UI_ERROR_MESSAGES parle
      email(f.email);
      minLength(f.password, 8, { message: 'Au moins 8 caractères.' }); // message du schéma
      validate(f.nickname, ({ value }) => (value() === 'admin' ? { kind: 'reserved' } : undefined));
    },
    { submission: { action: async () => undefined } },
  );
}

/** Texte affiché par un ui-field-error ('' s'il n'affiche rien). */
const errorText = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)?.textContent?.trim() ?? '';

describe('FieldError (Signal Forms)', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  const stable = () => fixture.whenStable();
  const set = async (patch: Partial<Account>) => {
    host.model.update((m) => ({ ...m, ...patch }));
    await stable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await stable();
  });

  it("n'affiche rien tant que le champ n'est pas touché, même invalide", () => {
    expect(host.form.email().invalid()).toBe(true);
    expect(errorText(fixture, 'email-error')).toBe('');
  });

  it("affiche l'erreur une fois le champ touché (message du dictionnaire, par kind)", async () => {
    host.form.email().markAsTouched();
    await stable();
    expect(errorText(fixture, 'email-error')).toBe('Ce champ est requis');
  });

  it("n'affiche que la PREMIÈRE erreur", async () => {
    host.form.email().markAsTouched();
    await set({ email: 'pas-un-email' });
    expect(errorText(fixture, 'email-error')).toBe('Adresse email invalide');
  });

  it('le message posé dans le schéma passe avant le dictionnaire', async () => {
    host.form.password().markAsTouched();
    await set({ password: 'abc' });
    expect(errorText(fixture, 'password-error')).toBe('Au moins 8 caractères.');
  });

  it('disparaît dès que le champ devient valide', async () => {
    host.form.email().markAsTouched();
    await set({ email: 'ada@example.com' });
    expect(errorText(fixture, 'email-error')).toBe('');
  });

  it('affiche les erreurs après soumission, même sur des champs jamais touchés à la main', async () => {
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await stable();
    expect(errorText(fixture, 'email-error')).toBe('Ce champ est requis');
  });

  it("l'erreur est un ui-message error simple, annoncé (role=alert)", async () => {
    host.form.email().markAsTouched();
    await stable();
    const box = (fixture.nativeElement as HTMLElement).querySelector('#email-error .ui-message');
    expect(box?.classList).toContain('ui-message-error');
    expect(box?.classList).toContain('ui-message-simple');
    expect(box?.getAttribute('role')).toBe('alert');
  });

  it("garde l'id sur l'hôte : aria-describedby de l'input pointe bien vers le message", async () => {
    host.form.email().markAsTouched();
    await stable();
    const el = fixture.nativeElement as HTMLElement;
    const describedBy = el.querySelector('#email')?.getAttribute('aria-describedby');
    expect(el.querySelector(`#${describedBy}`)?.textContent?.trim()).toBe('Ce champ est requis');
  });

  it('affiche un message générique pour une erreur inconnue sans message', async () => {
    host.form.nickname().markAsTouched();
    await set({ nickname: 'admin' });
    expect(errorText(fixture, 'nickname-error')).toBe(FALLBACK_ERROR_MESSAGE);
  });
});

describe('FieldError — messages fournis par l’app (provideErrorMessages)', () => {
  it('ajoute un message pour un kind maison et garde les autres par défaut', async () => {
    TestBed.configureTestingModule({
      providers: [provideErrorMessages({ reserved: () => 'Ce pseudo est réservé' })],
    });
    const fixture = TestBed.createComponent(Host);
    const host = fixture.componentInstance;
    await fixture.whenStable();

    host.model.update((m) => ({ ...m, nickname: 'admin' }));
    host.form().markAsTouched();
    await fixture.whenStable();

    expect(errorText(fixture, 'nickname-error')).toBe('Ce pseudo est réservé');
    expect(errorText(fixture, 'email-error')).toBe('Ce champ est requis');
  });
});
