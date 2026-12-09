import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ICONS } from '../icons/icons';
import { Message } from './message';

/** Le bloc .ui-message rendu à l'intérieur de <ui-message>. */
const box = (fixture: ComponentFixture<unknown>): HTMLElement => fixture.nativeElement.querySelector('.ui-message');

describe('Message', () => {
  let fixture: ComponentFixture<Message>;

  const set = async (name: string, value: unknown) => {
    fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Message] }).compileComponents();
    fixture = TestBed.createComponent(Message);
    await fixture.whenStable();
  });

  describe('text', () => {
    it('affiche le texte passé en input', async () => {
      await set('text', 'Profil enregistré');
      expect(box(fixture).textContent?.trim()).toBe('Profil enregistré');
    });

    it('suit les changements du texte', async () => {
      await set('text', 'Un');
      await set('text', 'Deux');
      expect(box(fixture).textContent?.trim()).toBe('Deux');
    });
  });

  describe('severity', () => {
    it('a la classe de base ui-message', () => {
      expect(box(fixture).classList).toContain('ui-message');
    });

    it('vaut info par défaut', () => {
      expect(box(fixture).classList).toContain('ui-message-info');
    });

    it.each(['success', 'warn', 'error'])('ajoute ui-message-%s', async (severity) => {
      await set('severity', severity);
      expect(box(fixture).classList).toContain(`ui-message-${severity}`);
      expect(box(fixture).classList).not.toContain('ui-message-info');
    });
  });

  // Un message qui apparaît doit être ANNONCÉ par le lecteur d'écran, sinon un non-voyant ne le sait pas.
  describe('accessibilité (role)', () => {
    it.each([
      ['info', 'status'],
      ['success', 'status'],
      ['warn', 'alert'],
      ['error', 'alert'],
    ])('severity %s → role="%s"', async (severity, role) => {
      await set('severity', severity);
      expect(box(fixture).getAttribute('role')).toBe(role);
    });
  });

  describe('variant', () => {
    it("n'ajoute aucune classe de variante par défaut", () => {
      expect(box(fixture).className).not.toMatch(/ui-message-(outlined|simple|undefined)/);
    });

    it.each(['outlined', 'simple'])('ajoute ui-message-%s', async (variant) => {
      await set('variant', variant);
      expect(box(fixture).classList).toContain(`ui-message-${variant}`);
    });

    it('se combine avec la severity', async () => {
      await set('severity', 'error');
      await set('variant', 'outlined');
      expect(box(fixture).classList).toContain('ui-message-error');
      expect(box(fixture).classList).toContain('ui-message-outlined');
    });
  });

  describe('size', () => {
    it("n'ajoute aucune classe de taille par défaut", () => {
      expect(box(fixture).className).not.toMatch(/ui-message-(sm|lg)/);
    });

    it.each([
      ['small', 'ui-message-sm'],
      ['large', 'ui-message-lg'],
    ])('size %s → %s', async (size, cls) => {
      await set('size', size);
      expect(box(fixture).classList).toContain(cls);
    });
  });

  describe('icon', () => {
    const svg = () => box(fixture).querySelector('svg');

    it("n'affiche pas d'icône par défaut", () => {
      expect(svg()).toBeNull();
    });

    it("affiche l'icône demandée, décorative", async () => {
      await set('icon', 'check');
      expect(svg()?.classList).toContain('ui-message-icon');
      expect(svg()?.querySelector('path')?.getAttribute('d')).toBe(ICONS.check);
      expect(svg()?.getAttribute('aria-hidden')).toBe('true');
      expect(svg()?.getAttribute('focusable')).toBe('false');
    });

    it('garde le texte à côté de l\'icône', async () => {
      await set('icon', 'times');
      await set('text', 'Erreur');
      expect(box(fixture).textContent?.trim()).toBe('Erreur');
    });
  });

  describe('dt', () => {
    it('pose les variables --dsl-message-* sur l\'hôte', async () => {
      await set('dt', { borderRadius: '0', info: { background: '{violet.50}' } });
      const host: HTMLElement = fixture.nativeElement;
      expect(host.style.getPropertyValue('--dsl-message-border-radius')).toBe('0');
      expect(host.style.getPropertyValue('--dsl-message-info-background')).toBe('var(--dsl-violet-50)');
    });
  });
});

@Component({
  imports: [Message],
  template: `<ui-message severity="error" text="ignoré"><strong>Mot de passe</strong> trop court</ui-message>`,
})
class ProjectedHost {}

describe('Message — contenu projeté', () => {
  it('le contenu projeté l\'emporte sur text', async () => {
    const fixture = TestBed.createComponent(ProjectedHost);
    await fixture.whenStable();

    expect(box(fixture).textContent?.trim()).toBe('Mot de passe trop court');
    expect(box(fixture).querySelector('strong')?.textContent).toBe('Mot de passe');
  });
});
