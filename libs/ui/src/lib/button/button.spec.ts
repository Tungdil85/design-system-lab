import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ICONS } from '../icons/icons';
import { Button } from './button';

/** Le <button> natif rendu à l'intérieur de <ui-button>. */
const innerButton = (fixture: ComponentFixture<unknown>): HTMLButtonElement =>
  fixture.nativeElement.querySelector('button');

describe('Button', () => {
  let fixture: ComponentFixture<Button>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Button] }).compileComponents();
    fixture = TestBed.createComponent(Button);
    await fixture.whenStable();
  });

  it('rend un <button> natif de type "button" (pas "submit" : ne soumet pas un formulaire par accident)', () => {
    expect(innerButton(fixture)).toBeTruthy();
    expect(innerButton(fixture).type).toBe('button');
  });

  describe('label', () => {
    it('affiche le label passé en input', async () => {
      // setInput passe par Angular comme le ferait un template parent :
      // `component.label = …` est refusé, car un input() est un signal en lecture seule.
      fixture.componentRef.setInput('label', 'Suivant');
      await fixture.whenStable();

      expect(innerButton(fixture).textContent?.trim()).toBe('Suivant');
    });

    it('suit les changements du label', async () => {
      fixture.componentRef.setInput('label', 'Suivant');
      await fixture.whenStable();
      fixture.componentRef.setInput('label', 'Précédent');
      await fixture.whenStable();

      expect(innerButton(fixture).textContent?.trim()).toBe('Précédent');
    });

    it("n'affiche rien sans label ni contenu", () => {
      expect(innerButton(fixture).textContent?.trim()).toBe('');
    });
  });

  // Mini-étape 3 : comme Optimus (`p-button p-button-danger`), les classes sont sur le <button> natif.
  describe('severity', () => {
    it('porte toujours la classe de base ui-button', () => {
      expect(innerButton(fixture).classList).toContain('ui-button');
    });

    it('vaut primary par défaut', () => {
      expect(innerButton(fixture).classList).toContain('ui-button-primary');
    });

    it.each(['secondary', 'success', 'danger'] as const)('ajoute la classe ui-button-%s', async (severity) => {
      fixture.componentRef.setInput('severity', severity);
      await fixture.whenStable();

      expect(innerButton(fixture).classList).toContain(`ui-button-${severity}`);
      expect(innerButton(fixture).classList).not.toContain('ui-button-primary');
    });

    it("n'a qu'une seule classe de severity à la fois quand elle change", async () => {
      fixture.componentRef.setInput('severity', 'danger');
      await fixture.whenStable();
      fixture.componentRef.setInput('severity', 'success');
      await fixture.whenStable();

      const severityClasses = [...innerButton(fixture).classList].filter((c) => c !== 'ui-button');
      expect(severityClasses).toEqual(['ui-button-success']);
    });
  });

  // Mini-étape 4 : comme Optimus (`p-button-outlined`, `p-button-text`), la variante s'AJOUTE à la severity.
  describe('variant', () => {
    it("n'a aucune classe de variante par défaut (bouton plein)", () => {
      expect(innerButton(fixture).classList).not.toContain('ui-button-outlined');
      expect(innerButton(fixture).classList).not.toContain('ui-button-text');
    });

    it.each(['outlined', 'text'] as const)('ajoute la classe ui-button-%s', async (variant) => {
      fixture.componentRef.setInput('variant', variant);
      await fixture.whenStable();

      expect(innerButton(fixture).classList).toContain(`ui-button-${variant}`);
    });

    it('se combine avec la severity (danger + outlined)', async () => {
      fixture.componentRef.setInput('severity', 'danger');
      fixture.componentRef.setInput('variant', 'outlined');
      await fixture.whenStable();

      expect([...innerButton(fixture).classList].sort()).toEqual(
        ['ui-button', 'ui-button-danger', 'ui-button-outlined'].sort(),
      );
    });

    it('retire la classe quand la variante repasse à undefined', async () => {
      fixture.componentRef.setInput('variant', 'text');
      await fixture.whenStable();
      fixture.componentRef.setInput('variant', undefined);
      await fixture.whenStable();

      expect(innerButton(fixture).classList).not.toContain('ui-button-text');
      expect(innerButton(fixture).className).not.toContain('undefined');
    });
  });

  // Mini-étape 5 : comme Optimus (`p-button-sm`, `p-button-lg`), une classe de taille, absente par défaut.
  describe('size', () => {
    it("n'a aucune classe de taille par défaut (taille normale)", () => {
      expect(innerButton(fixture).classList).not.toContain('ui-button-sm');
      expect(innerButton(fixture).classList).not.toContain('ui-button-lg');
    });

    it.each([
      ['small', 'ui-button-sm'],
      ['large', 'ui-button-lg'],
    ] as const)('size="%s" ajoute la classe %s', async (size, expectedClass) => {
      fixture.componentRef.setInput('size', size);
      await fixture.whenStable();

      expect(innerButton(fixture).classList).toContain(expectedClass);
    });

    it('se combine avec severity et variant', async () => {
      fixture.componentRef.setInput('severity', 'secondary');
      fixture.componentRef.setInput('variant', 'text');
      fixture.componentRef.setInput('size', 'large');
      await fixture.whenStable();

      expect([...innerButton(fixture).classList].sort()).toEqual(
        ['ui-button', 'ui-button-lg', 'ui-button-secondary', 'ui-button-text'].sort(),
      );
    });
  });

  // Mini-étape 6 : disabled et loading.
  describe('disabled', () => {
    it("n'est pas désactivé par défaut", () => {
      expect(innerButton(fixture).disabled).toBe(false);
    });

    it('désactive le <button> natif (pas seulement un style : plus de clic, plus de focus clavier)', async () => {
      fixture.componentRef.setInput('disabled', true);
      await fixture.whenStable();

      expect(innerButton(fixture).disabled).toBe(true);
    });
  });

  describe('loading', () => {
    it("n'affiche pas de spinner par défaut", () => {
      expect(innerButton(fixture).querySelector('.ui-button-spinner')).toBeNull();
      expect(innerButton(fixture).getAttribute('aria-busy')).toBeNull();
    });

    describe('quand loading est vrai', () => {
      beforeEach(async () => {
        fixture.componentRef.setInput('label', 'Envoyer');
        fixture.componentRef.setInput('loading', true);
        await fixture.whenStable();
      });

      it('affiche un spinner, caché aux lecteurs d’écran (purement décoratif)', () => {
        const spinner = innerButton(fixture).querySelector('.ui-button-spinner');
        expect(spinner).toBeTruthy();
        expect(spinner?.getAttribute('aria-hidden')).toBe('true');
      });

      it('annonce l’attente avec aria-busy="true"', () => {
        expect(innerButton(fixture).getAttribute('aria-busy')).toBe('true');
      });

      it('désactive le bouton (pas de double envoi pendant le chargement)', () => {
        expect(innerButton(fixture).disabled).toBe(true);
      });

      it('garde le label visible', () => {
        expect(innerButton(fixture).textContent).toContain('Envoyer');
      });

      it('ajoute la classe ui-button-loading', () => {
        expect(innerButton(fixture).classList).toContain('ui-button-loading');
      });
    });
  });

  // Mini-étape 7 : icon et iconPos. Les tracés viennent de ICONS (libs/ui/src/lib/icons/icons.ts).
  describe('icon', () => {
    const icon = () => innerButton(fixture).querySelector('svg.ui-button-icon');

    it("n'affiche aucune icône par défaut", () => {
      expect(icon()).toBeNull();
    });

    describe('avec icon="check"', () => {
      beforeEach(async () => {
        fixture.componentRef.setInput('label', 'Valider');
        fixture.componentRef.setInput('icon', 'check');
        await fixture.whenStable();
      });

      it('affiche un <svg> dont le tracé est celui de ICONS.check', () => {
        expect(icon()).toBeTruthy();
        expect(icon()?.getAttribute('viewBox')).toBe('0 0 24 24');
        expect(icon()?.querySelector('path')?.getAttribute('d')).toBe(ICONS.check);
      });

      it('est décorative : cachée aux lecteurs d’écran et jamais focusable', () => {
        expect(icon()?.getAttribute('aria-hidden')).toBe('true');
        expect(icon()?.getAttribute('focusable')).toBe('false');
      });

      it('garde le label', () => {
        expect(innerButton(fixture).textContent).toContain('Valider');
      });

      it('change de tracé quand icon change', async () => {
        fixture.componentRef.setInput('icon', 'plus');
        await fixture.whenStable();

        expect(icon()?.querySelector('path')?.getAttribute('d')).toBe(ICONS.plus);
      });

      it('est à gauche par défaut (classe ui-button-icon-left)', () => {
        expect(icon()?.classList).toContain('ui-button-icon-left');
      });

      it('passe à droite avec iconPos="right"', async () => {
        fixture.componentRef.setInput('iconPos', 'right');
        await fixture.whenStable();

        expect(icon()?.classList).toContain('ui-button-icon-right');
        expect(icon()?.classList).not.toContain('ui-button-icon-left');
      });

      it('est remplacée par le spinner pendant loading (comme Optimus)', async () => {
        fixture.componentRef.setInput('loading', true);
        await fixture.whenStable();

        expect(icon()).toBeNull();
        expect(innerButton(fixture).querySelector('.ui-button-spinner')).toBeTruthy();
      });
    });
  });

  describe('type', () => {
    it.each(['submit', 'reset'])('transmet type="%s" au <button> natif', async (type) => {
      fixture.componentRef.setInput('type', type);
      await fixture.whenStable();

      expect(innerButton(fixture).type).toBe(type);
    });
  });

  // Le focus est sur le <button> INTERNE : c'est lui qui doit porter le nom accessible, pas <ui-button>.
  describe('ariaLabel', () => {
    it("n'ajoute pas d'aria-label par défaut", () => {
      expect(innerButton(fixture).hasAttribute('aria-label')).toBe(false);
    });

    it('donne un nom accessible à un bouton icône seule', async () => {
      fixture.componentRef.setInput('icon', 'times');
      fixture.componentRef.setInput('ariaLabel', 'Fermer');
      await fixture.whenStable();

      expect(innerButton(fixture).getAttribute('aria-label')).toBe('Fermer');
      expect(innerButton(fixture).textContent?.trim()).toBe('');
    });
  });

  describe('dt (surcharge des tokens pour cette instance)', () => {
    const host = (): HTMLElement => fixture.nativeElement;

    it('ne pose aucune variable par défaut', () => {
      expect(host().getAttribute('style') ?? '').not.toContain('--dsl-');
    });

    it('pose les variables --dsl-button-* sur l\'hôte', async () => {
      fixture.componentRef.setInput('dt', { borderRadius: '9999px', primary: { background: '{violet.500}' } });
      await fixture.whenStable();

      expect(host().style.getPropertyValue('--dsl-button-border-radius')).toBe('9999px');
      expect(host().style.getPropertyValue('--dsl-button-primary-background')).toBe('var(--dsl-violet-500)');
    });

    it('retire les variables quand dt redevient vide', async () => {
      fixture.componentRef.setInput('dt', { borderRadius: '9999px' });
      await fixture.whenStable();
      fixture.componentRef.setInput('dt', undefined);
      await fixture.whenStable();

      expect(host().style.getPropertyValue('--dsl-button-border-radius')).toBe('');
    });
  });
});

// --- Contenu projeté : <ui-button>Suivant</ui-button> -----------------------------
// La projection se fait depuis un template parent : il faut un composant hôte de test.

@Component({
  imports: [Button],
  template: `<ui-button>Suivant</ui-button>`,
})
class ProjectedHost {}

@Component({
  imports: [Button],
  template: `<ui-button label="Label ignoré"><strong>Contenu</strong></ui-button>`,
})
class ProjectedWithLabelHost {}

describe('Button — contenu projeté', () => {
  it('affiche le contenu placé entre les balises', async () => {
    const fixture = TestBed.createComponent(ProjectedHost);
    await fixture.whenStable();

    expect(innerButton(fixture).textContent?.trim()).toBe('Suivant');
  });

  it("le contenu projeté l'emporte sur le label (le label n'est que le contenu par défaut)", async () => {
    const fixture = TestBed.createComponent(ProjectedWithLabelHost);
    await fixture.whenStable();

    expect(innerButton(fixture).querySelector('strong')?.textContent).toBe('Contenu');
    expect(innerButton(fixture).textContent).not.toContain('Label ignoré');
  });
});

// --- booleanAttribute : <ui-button disabled /> doit marcher SANS crochets, comme sur un <button> natif ---
// Sans `transform: booleanAttribute`, `disabled` (attribut nu) passerait la chaîne '' (fausse en JS),
// et `disabled="false"` passerait la chaîne 'false' (vraie en JS).

@Component({
  imports: [Button],
  template: `
    <ui-button id="bare" disabled />
    <ui-button id="bare-loading" loading />
    <ui-button id="string-false" disabled="false" />
  `,
})
class BooleanAttributeHost {}

describe('Button — attributs booléens (booleanAttribute)', () => {
  let fixture: ComponentFixture<BooleanAttributeHost>;
  const buttonIn = (id: string): HTMLButtonElement => fixture.nativeElement.querySelector(`#${id} button`);

  beforeEach(async () => {
    fixture = TestBed.createComponent(BooleanAttributeHost);
    await fixture.whenStable();
  });

  it('`disabled` sans valeur désactive le bouton', () => {
    expect(buttonIn('bare').disabled).toBe(true);
  });

  it('`loading` sans valeur active le chargement', () => {
    expect(buttonIn('bare-loading').getAttribute('aria-busy')).toBe('true');
  });

  it('`disabled="false"` (la chaîne) laisse aussi le bouton actif', () => {
    expect(buttonIn('string-false').disabled).toBe(false);
  });
});

// type="submit" doit VRAIMENT soumettre le formulaire parent (cas du « Suivant » du wizard).
@Component({
  imports: [Button],
  template: `
    <form (submit)="$event.preventDefault(); submitted = submitted + 1">
      <ui-button #submit type="submit" label="Envoyer" />
      <ui-button #plain label="Annuler" />
    </form>
  `,
})
class FormHost {
  submitted = 0;
}

describe('Button — dans un formulaire', () => {
  it('type="submit" soumet le formulaire, le type par défaut non', async () => {
    const fixture = TestBed.createComponent(FormHost);
    await fixture.whenStable();
    const [submit, plain] = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;

    plain.click();
    expect(fixture.componentInstance.submitted).toBe(0);

    submit.click();
    expect(fixture.componentInstance.submitted).toBe(1);
  });
});
