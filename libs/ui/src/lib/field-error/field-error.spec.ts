import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DEFAULT_ERROR_MESSAGES, FALLBACK_ERROR_MESSAGE, provideErrorMessages } from './error-messages';
import { FieldError } from './field-error';

@Component({
  imports: [FieldError, ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="(null)">
      <input id="email" formControlName="email" aria-describedby="email-error" />
      <ui-field-error id="email-error" [control]="form.controls.email" />
      <input id="password" formControlName="password" />
      <ui-field-error id="password-error" [control]="form.controls.password" />
      <button type="submit">Envoyer</button>
    </form>
  `,
})
class Host {
  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: Validators.minLength(8) }),
  });
}

/** Texte affiché par un ui-field-error ('' s'il n'affiche rien). */
const errorText = (fixture: ComponentFixture<unknown>, id: string) =>
  (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)?.textContent?.trim() ?? '';

describe('FieldError', () => {
  let fixture: ComponentFixture<Host>;
  let form: Host['form'];

  const stable = () => fixture.whenStable();

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    form = fixture.componentInstance.form;
    await stable();
  });

  it("n'affiche rien tant que le champ n'est pas touché, même invalide", () => {
    expect(form.controls.email.invalid).toBe(true);
    expect(errorText(fixture, 'email-error')).toBe('');
  });

  it("affiche l'erreur une fois le champ touché", async () => {
    form.controls.email.markAsTouched();
    await stable();
    expect(errorText(fixture, 'email-error')).toBe('Ce champ est requis');
  });

  it("n'affiche que la PREMIÈRE erreur", async () => {
    form.controls.email.markAsTouched();
    await stable();
    // Vide : required ET (pour Angular) pas d'erreur email. Une valeur fausse : seulement email.
    expect(errorText(fixture, 'email-error')).toBe('Ce champ est requis');

    form.controls.email.setValue('pas-un-email');
    await stable();
    expect(errorText(fixture, 'email-error')).toBe('Adresse email invalide');
  });

  it("utilise les détails de l'erreur (minlength → requiredLength)", async () => {
    form.controls.password.setValue('abc');
    form.controls.password.markAsTouched();
    await stable();
    expect(errorText(fixture, 'password-error')).toBe('Au moins 8 caractères');
  });

  it('disparaît dès que le champ devient valide', async () => {
    form.controls.email.markAsTouched();
    await stable();
    form.controls.email.setValue('ada@example.com');
    await stable();
    expect(errorText(fixture, 'email-error')).toBe('');
  });

  it('affiche toutes les erreurs après soumission, même sur des champs jamais touchés', async () => {
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await stable();
    expect(form.controls.password.touched).toBe(false);
    expect(errorText(fixture, 'email-error')).toBe('Ce champ est requis');
  });

  it("l'erreur est un ui-message error simple, annoncé (role=alert)", async () => {
    form.controls.email.markAsTouched();
    await stable();
    const box = (fixture.nativeElement as HTMLElement).querySelector('#email-error .ui-message');
    expect(box?.classList).toContain('ui-message-error');
    expect(box?.classList).toContain('ui-message-simple');
    expect(box?.getAttribute('role')).toBe('alert');
  });

  it("garde l'id sur l'hôte : aria-describedby de l'input pointe bien vers le message", async () => {
    form.controls.email.markAsTouched();
    await stable();
    const el = fixture.nativeElement as HTMLElement;
    const describedBy = el.querySelector('#email')?.getAttribute('aria-describedby');
    expect(el.querySelector(`#${describedBy}`)?.textContent?.trim()).toBe('Ce champ est requis');
  });

  it('affiche un message générique pour une erreur inconnue', async () => {
    form.controls.email.setErrors({ emailTaken: true });
    form.controls.email.markAsTouched();
    await stable();
    expect(errorText(fixture, 'email-error')).toBe(FALLBACK_ERROR_MESSAGE);
  });
});

describe('FieldError — messages fournis par l’app (provideErrorMessages)', () => {
  it('ajoute un message et garde les autres par défaut', async () => {
    TestBed.configureTestingModule({
      providers: [provideErrorMessages({ emailTaken: () => 'Cet email est déjà inscrit' })],
    });
    const fixture = TestBed.createComponent(Host);
    const { email, password } = fixture.componentInstance.form.controls;
    await fixture.whenStable();

    email.setErrors({ emailTaken: true });
    email.markAsTouched();
    password.setValue('abc');
    password.markAsTouched();
    await fixture.whenStable();

    expect(errorText(fixture, 'email-error')).toBe('Cet email est déjà inscrit');
    expect(errorText(fixture, 'password-error')).toBe(DEFAULT_ERROR_MESSAGES['minlength']?.({ requiredLength: 8 }));
  });
});
