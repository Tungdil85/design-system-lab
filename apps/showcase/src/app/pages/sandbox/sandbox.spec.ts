import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sandbox } from './sandbox';

const CHECK_URL = '/api/registrations/check-email';

describe('Sandbox (Signal Forms)', () => {
  let component: Sandbox;
  let fixture: ComponentFixture<Sandbox>;
  let el: HTMLElement;
  let http: HttpTestingController;

  /** Répond à toutes les vérifications d'e-mail en attente (whenStable attend les requêtes HTTP). */
  const answerEmailChecks = (taken = false) => {
    TestBed.tick();
    http.match((r) => r.url === CHECK_URL).forEach((r) => r.flush({ taken }));
  };

  const button = (label: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim().startsWith(label))!;

  const type = (target: HTMLInputElement, value: string) => {
    target.value = value;
    target.dispatchEvent(new Event('input'));
    target.dispatchEvent(new Event('blur'));
  };

  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sandbox],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Sandbox);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('est invalide au départ, sans afficher d’erreur', () => {
    expect(component.form().invalid()).toBe(true);
    expect(el.querySelector('.error')).toBeNull();
  });

  it('écrit dans le modèle quand on tape', async () => {
    const first = input('sb-first-name');
    first.value = 'Grace';
    first.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(component.model().firstName).toBe('Grace');
  });

  it('affiche le message après blur', async () => {
    const first = input('sb-first-name');
    first.value = 'a';
    first.dispatchEvent(new Event('input'));
    first.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(el.querySelector('#sb-first-name-error')?.textContent).toContain(
      '2 caractères minimum.',
    );
    expect(first.getAttribute('aria-invalid')).toBe('true');
    expect(first.getAttribute('aria-describedby')).toBe('sb-first-name-error');
  });

  it('valide l’e-mail', async () => {
    component.model.update((m) => ({
      ...m,
      firstName: 'Ada',
      email: 'pas-un-mail',
    }));
    component.form.email().markAsTouched();
    await fixture.whenStable();
    expect(el.querySelector('#sb-email-error')?.textContent).toContain(
      "Format d'e-mail invalide.",
    );
  });

  it('« Remplir » met à jour les inputs', async () => {
    button('Remplir').click();
    TestBed.tick();
    http.expectOne((req) => req.url === CHECK_URL).flush({ taken: false });
    await fixture.whenStable();
    expect(input('sb-first-name').value).toBe('Ada');
    expect(input('sb-email').value).toBe('ada@lovelace.dev');
  });

  describe('e-mail déjà inscrit (validateHttp)', () => {
    const base = { firstName: 'Ada', ticket: 'standard' as const, studentCard: '', companions: [] };

    afterEach(() => http.verify());

    it('n’appelle pas le serveur si l’e-mail est vide ou mal formé', () => {
      component.model.set({ ...base, email: 'pas-un-mail' });
      TestBed.tick();
      http.expectNone(CHECK_URL);
    });

    it('est en attente pendant l’appel, ni valide ni invalide', async () => {
      component.model.set({ ...base, email: 'grace@hopper.dev' });
      TestBed.tick();
      const req = http.expectOne((r) => r.url === CHECK_URL);
      expect(req.request.params.get('email')).toBe('grace@hopper.dev');
      expect(component.form.email().pending()).toBe(true);
      expect(component.form().valid()).toBe(false);
      expect(component.form().invalid()).toBe(false);

      req.flush({ taken: false });
      await fixture.whenStable();
      expect(component.form.email().pending()).toBe(false);
      expect(component.form().valid()).toBe(true);
    });

    it('signale un e-mail déjà pris', async () => {
      component.model.set({ ...base, email: 'ada@lovelace.dev' });
      component.form.email().markAsTouched();
      TestBed.tick();
      http.expectOne((r) => r.url === CHECK_URL).flush({ taken: true });
      await fixture.whenStable();
      expect(component.form.email().errors()[0].kind).toBe('emailTaken');
      expect(el.querySelector('#sb-email-error')?.textContent).toContain('Cet e-mail est déjà inscrit.');
    });

    it('ne bloque pas si le serveur est en erreur', async () => {
      component.model.set({ ...base, email: 'grace@hopper.dev' });
      TestBed.tick();
      http.expectOne((r) => r.url === CHECK_URL).flush(null, { status: 500, statusText: 'Erreur' });
      await fixture.whenStable();
      expect(component.form().valid()).toBe(true);
    });
  });

  describe('carte étudiante (champ conditionnel)', () => {
    const valid = { firstName: 'Ada', email: 'ada@lovelace.dev', companions: [] };

    it('est cachée et ignorée pour un billet standard', async () => {
      component.model.set({ ...valid, ticket: 'standard', studentCard: '' });
      answerEmailChecks();
      await fixture.whenStable();
      expect(component.form.studentCard().hidden()).toBe(true);
      expect(el.querySelector('#sb-student-card')).toBeNull();
      expect(component.form().valid()).toBe(true);
    });

    it('est obligatoire et au bon format pour un billet étudiant', async () => {
      component.model.set({ ...valid, ticket: 'etudiant', studentCard: '' });
      answerEmailChecks();
      await fixture.whenStable();
      expect(el.querySelector('#sb-student-card')).not.toBeNull();
      expect(component.form().valid()).toBe(false);

      component.model.update((m) => ({ ...m, studentCard: 'ETU-12' }));
      component.form.studentCard().markAsTouched();
      answerEmailChecks();
      await fixture.whenStable();
      expect(el.querySelector('#sb-student-card-error')?.textContent).toContain(
        'Format attendu',
      );

      component.model.update((m) => ({ ...m, studentCard: 'ETU-123456' }));
      answerEmailChecks();
      await fixture.whenStable();
      expect(component.form().valid()).toBe(true);
    });

    it('garde la valeur quand on repasse en standard', async () => {
      component.model.set({
        ...valid,
        ticket: 'etudiant',
        studentCard: 'ETU-12',
      });
      answerEmailChecks();
      await fixture.whenStable();
      component.model.update((m) => ({ ...m, ticket: 'standard' }));
      answerEmailChecks();
      await fixture.whenStable();
      expect(component.form().valid()).toBe(true);
      expect(component.model().studentCard).toBe('ETU-12');
    });
  });

  describe('accompagnants (applyEach)', () => {
    beforeEach(async () => {
      component.model.set({
        firstName: 'Ada',
        email: 'ada@lovelace.dev',
        ticket: 'standard',
        studentCard: '',
        companions: [],
      });
      answerEmailChecks();
      await fixture.whenStable();
    });

    it('ajoute des lignes jusqu’à 3, puis désactive le bouton', async () => {
      for (let i = 0; i < 3; i++) button('Ajouter').click();
      await fixture.whenStable();
      expect(component.model().companions).toHaveLength(3);
      expect(el.querySelectorAll('[role="group"]')).toHaveLength(3);
      expect(el.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Accompagnant 1');
      expect(button('Ajouter').disabled).toBe(true);
    });

    it('applique les règles à chaque élément, même ajouté après coup', async () => {
      button('Ajouter').click();
      button('Ajouter').click();
      await fixture.whenStable();
      expect(component.form().valid()).toBe(false);

      type(input('sb-companion-0-first'), 'Grace');
      type(input('sb-companion-0-last'), 'Hopper');
      type(input('sb-companion-1-first'), 'Alan');
      input('sb-companion-1-last').dispatchEvent(new Event('blur'));
      await fixture.whenStable();

      // toMatchObject et pas toEqual : Signal Forms pose une clé Symbol cachée sur chaque élément (son identité).
      expect(component.model().companions[0]).toMatchObject({ firstName: 'Grace', lastName: 'Hopper' });
      expect(el.querySelector('#sb-companion-0-last-error')).toBeNull();
      expect(el.querySelector('#sb-companion-1-last-error')?.textContent).toContain('Le nom est obligatoire.');
      expect(component.form().valid()).toBe(false);

      type(input('sb-companion-1-last'), 'Turing');
      await fixture.whenStable();
      expect(component.form().valid()).toBe(true);
    });

    it('retirer la 1re ligne ne fait pas glisser la saisie ni les erreurs de la 2e', async () => {
      button('Ajouter').click();
      button('Ajouter').click();
      await fixture.whenStable();
      type(input('sb-companion-0-first'), 'Grace');
      type(input('sb-companion-0-last'), 'Hopper');
      type(input('sb-companion-1-first'), 'Alan');
      input('sb-companion-1-last').dispatchEvent(new Event('blur'));
      await fixture.whenStable();

      button('Retirer').click();
      await fixture.whenStable();

      expect(component.model().companions).toMatchObject([{ firstName: 'Alan', lastName: '' }]);
      expect(input('sb-companion-0-first').value).toBe('Alan');
      // L'erreur (touché + vide) a suivi la ligne d'Alan, elle n'a pas disparu ni changé de ligne.
      expect(el.querySelector('#sb-companion-0-last-error')?.textContent).toContain('Le nom est obligatoire.');
      expect(el.querySelector('#sb-companion-0-first-error')).toBeNull();
    });
  });

  describe('envoi (submit + formRoot)', () => {
    const ready = {
      firstName: 'Ada',
      email: 'grace@hopper.dev',
      ticket: 'standard' as const,
      studentCard: '',
      companions: [],
    };
    const submitForm = () => el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

    /** L'action attend un setTimeout (faux serveur) : whenStable ne le voit pas, on laisse passer un tour. */
    const serverResponds = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };

    beforeEach(() => (component.serverDelay = 0));

    it('formulaire vide : tout est marqué touché, focus sur le 1er champ, aucun envoi', async () => {
      submitForm();
      await fixture.whenStable();
      expect(el.querySelector('#sb-first-name-error')).not.toBeNull();
      expect(el.querySelector('#sb-email-error')).not.toBeNull();
      expect(document.activeElement).toBe(input('sb-first-name'));
      expect(component.sent()).toBeNull();
    });

    it('formulaire valide : envoie, puis confirme', async () => {
      component.model.set(ready);
      answerEmailChecks();
      await fixture.whenStable();

      const event = new Event('submit', { cancelable: true });
      el.querySelector('form')!.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(component.form().submitting()).toBe(true);
      await serverResponds();

      expect(component.form().submitting()).toBe(false);
      expect(component.sent()?.firstName).toBe('Ada');
      expect(el.querySelector('[role="status"].success')?.textContent).toContain('Inscription envoyée pour Ada.');
    });

    it('erreur serveur posée sur le champ prénom', async () => {
      component.model.set({ ...ready, firstName: 'Erreur' });
      answerEmailChecks();
      await fixture.whenStable();
      submitForm();
      await serverResponds();

      expect(component.sent()).toBeNull();
      expect(component.form.firstName().errors()[0].kind).toBe('server');
      expect(el.querySelector('#sb-first-name-error')?.textContent).toContain('Ce prénom est refusé par le serveur.');
      expect(component.form().invalid()).toBe(true);
    });

    it('n’envoie pas tant que la vérification de l’e-mail est en cours', async () => {
      component.model.set(ready);
      TestBed.tick();
      const check = http.expectOne((r) => r.url === CHECK_URL);
      expect(component.form().pending()).toBe(true);

      submitForm();
      await Promise.resolve();
      expect(component.form().submitting()).toBe(false);

      check.flush({ taken: false });
      await fixture.whenStable();
      expect(component.sent()).toBeNull();
    });
  });
});
