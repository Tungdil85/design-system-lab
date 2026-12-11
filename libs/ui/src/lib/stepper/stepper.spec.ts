import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Step } from './step';
import { Stepper } from './stepper';

// Étape 5 : ui-stepper + ui-step. Critères : [(value)] = étape courante ; aria-current="step" ;
// étapes cliquables seulement si accessibles ; pilotable au clavier.

@Component({
  imports: [Stepper, Step],
  template: `
    <ui-stepper [(value)]="current" [linear]="linear()">
      <ui-step value="participant" label="Participant" [completed]="done().participant">
        <ng-template let-next="next" let-first="first">
          <p class="content">Contenu participant (first={{ first }})</p>
          <button type="button" class="next" (click)="next()">Suivant</button>
        </ng-template>
      </ui-step>
      <ui-step value="billet" label="Billet" [completed]="done().billet" [invalid]="billetInvalid()">
        <ng-template let-next="next" let-prev="prev" let-value>
          <p class="content">Contenu billet ({{ value }})</p>
          <button type="button" class="prev" (click)="prev()">Précédent</button>
          <button type="button" class="next" (click)="next()">Suivant</button>
        </ng-template>
      </ui-step>
      <ui-step value="recap" label="Récapitulatif">
        <ng-template let-prev="prev" let-last="last" let-activate="activate">
          <p class="content">Contenu récap (last={{ last }})</p>
          <button type="button" class="edit" (click)="activate('participant')">Modifier</button>
        </ng-template>
      </ui-step>
    </ui-stepper>
  `,
})
class Host {
  readonly current = signal<unknown>('participant');
  readonly linear = signal(false);
  readonly done = signal({ participant: false, billet: false });
  readonly billetInvalid = signal(false);
}

describe('Stepper', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const el = () => fixture.nativeElement as HTMLElement;
  const headers = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.ui-stepper-header'));
  const items = () => Array.from(el().querySelectorAll<HTMLElement>('.ui-stepper-item'));
  const content = () => el().querySelector('.content')?.textContent?.trim();
  const panel = () => el().querySelector('.ui-stepper-panel') as HTMLElement;
  const click = async (selector: string) => {
    (el().querySelector(selector) as HTMLElement).click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('rendu', () => {
    it('une navigation nommée contenant une liste ORDONNÉE des étapes', () => {
      const nav = el().querySelector('nav');
      expect(nav?.getAttribute('aria-label')).toBe('Étapes');
      expect(nav?.querySelector('ol')?.children.length).toBe(3);
    });

    it('un <button type="button"> par étape, avec son libellé', () => {
      expect(headers().map((h) => h.type)).toEqual(['button', 'button', 'button']);
      expect(headers().map((h) => h.querySelector('.ui-stepper-label')?.textContent)).toEqual([
        'Participant',
        'Billet',
        'Récapitulatif',
      ]);
    });

    it('les pastilles numérotées sont décoratives (aria-hidden)', () => {
      const badges = headers().map((h) => h.querySelector('.ui-stepper-badge'));
      expect(badges.map((b) => b?.textContent?.trim())).toEqual(['1', '2', '3']);
      expect(badges.every((b) => b?.getAttribute('aria-hidden') === 'true')).toBe(true);
    });

    it("un trait entre les étapes, pas après la dernière", () => {
      expect(el().querySelectorAll('.ui-stepper-separator').length).toBe(2);
    });

    it("n'affiche QUE le contenu de l'étape active (rendu paresseux du ng-template)", () => {
      expect(el().querySelectorAll('.content').length).toBe(1);
      expect(content()).toContain('Contenu participant');
    });
  });

  describe('[(value)] et aria-current', () => {
    it('aria-current="step" sur l\'étape courante seulement', () => {
      expect(headers().map((h) => h.getAttribute('aria-current'))).toEqual(['step', null, null]);
      expect(items()[0].classList).toContain('ui-stepper-item-active');
    });

    it('le panneau est une région nommée par l\'en-tête actif', () => {
      expect(panel().getAttribute('role')).toBe('region');
      expect(panel().getAttribute('aria-labelledby')).toBe(headers()[0].id);
      expect(headers()[0].getAttribute('aria-controls')).toBe(panel().id);
    });

    it('le parent change la valeur → l\'étape affichée suit', async () => {
      host.current.set('recap');
      await fixture.whenStable();
      expect(content()).toContain('Contenu récap');
      expect(headers()[2].getAttribute('aria-current')).toBe('step');
    });

    it('une valeur inconnue → la première étape', async () => {
      host.current.set('nope');
      await fixture.whenStable();
      expect(content()).toContain('Contenu participant');
    });

    it('cliquer un en-tête change l\'étape ET remonte la valeur au parent', async () => {
      headers()[1].click();
      await fixture.whenStable();
      expect(host.current()).toBe('billet');
      expect(content()).toContain('Contenu billet');
    });

    it('les étapes déjà passées sont marquées (trait coloré)', async () => {
      host.current.set('recap');
      await fixture.whenStable();
      expect(items().map((i) => i.classList.contains('ui-stepper-item-passed'))).toEqual([true, true, false]);
    });
  });

  describe('actions du contenu (contexte du ng-template)', () => {
    it('next() passe à l\'étape suivante, prev() revient', async () => {
      await click('.next');
      expect(host.current()).toBe('billet');
      await click('.prev');
      expect(host.current()).toBe('participant');
    });

    it('$implicit = la valeur de l\'étape, first / last sont fournis', async () => {
      expect(content()).toContain('first=true');
      await click('.next');
      expect(content()).toContain('(billet)');
      host.current.set('recap');
      await fixture.whenStable();
      expect(content()).toContain('last=true');
    });

    it('activate(valeur) va à une étape précise', async () => {
      host.current.set('recap');
      await fixture.whenStable();
      await click('.edit');
      expect(host.current()).toBe('participant');
    });

    it('next() marche même en linéaire (c\'est l\'app qui valide avant d\'avancer)', async () => {
      host.linear.set(true);
      await fixture.whenStable();
      await click('.next');
      expect(host.current()).toBe('billet');
    });

    it('après next(), le focus va sur le nouveau panneau (le bouton cliqué a disparu)', async () => {
      await click('.next');
      await fixture.whenStable();
      expect(document.activeElement).toBe(panel());
      expect(panel().getAttribute('tabindex')).toBe('-1');
    });
  });

  describe('linear : étapes cliquables seulement si accessibles', () => {
    beforeEach(async () => {
      host.linear.set(true);
      await fixture.whenStable();
    });

    it('les étapes suivantes sont désactivées tant que les précédentes ne sont pas completed', () => {
      expect(headers().map((h) => h.disabled)).toEqual([false, true, true]);
    });

    it('completed débloque l\'étape suivante, pas celle d\'après', async () => {
      host.done.set({ participant: true, billet: false });
      await fixture.whenStable();
      expect(headers().map((h) => h.disabled)).toEqual([false, false, true]);
    });

    it('on peut toujours revenir en arrière', async () => {
      host.current.set('recap');
      await fixture.whenStable();
      expect(headers().map((h) => h.disabled)).toEqual([false, false, false]);
    });

    it('sans linear : tout est cliquable', async () => {
      host.linear.set(false);
      await fixture.whenStable();
      expect(headers().some((h) => h.disabled)).toBe(false);
    });
  });

  describe('états completed / invalid', () => {
    it('completed : pastille coche + « (terminée) » pour les lecteurs d\'écran', async () => {
      host.done.set({ participant: true, billet: false });
      host.current.set('billet');
      await fixture.whenStable();
      expect(items()[0].classList).toContain('ui-stepper-item-completed');
      expect(headers()[0].querySelector('.ui-stepper-badge svg')).toBeTruthy();
      expect(headers()[0].querySelector('.ui-stepper-sr-only')?.textContent).toBe('(terminée)');
    });

    it('invalid : pastille « ! » + « (erreur) »', async () => {
      host.billetInvalid.set(true);
      await fixture.whenStable();
      expect(items()[1].classList).toContain('ui-stepper-item-invalid');
      expect(headers()[1].querySelector('.ui-stepper-badge')?.textContent?.trim()).toBe('!');
      expect(headers()[1].querySelector('.ui-stepper-sr-only')?.textContent).toBe('(erreur)');
    });
  });

  describe('clavier', () => {
    const press = (target: HTMLElement, key: string) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

    it('flèches droite / gauche déplacent le focus entre les en-têtes, sans changer d\'étape', () => {
      headers()[0].focus();
      press(headers()[0], 'ArrowRight');
      expect(document.activeElement).toBe(headers()[1]);
      press(headers()[1], 'ArrowLeft');
      expect(document.activeElement).toBe(headers()[0]);
      expect(host.current()).toBe('participant');
    });

    it('Home / End vont au premier / dernier en-tête', () => {
      headers()[1].focus();
      press(headers()[1], 'End');
      expect(document.activeElement).toBe(headers()[2]);
      press(headers()[2], 'Home');
      expect(document.activeElement).toBe(headers()[0]);
    });

    it('les flèches sautent les en-têtes désactivés (linear)', async () => {
      host.linear.set(true);
      host.current.set('billet');
      await fixture.whenStable(); // participant + billet accessibles, récap non
      headers()[1].focus();
      press(headers()[1], 'ArrowRight');
      expect(document.activeElement).toBe(headers()[1]);
    });

    it('Entrée / Espace : natifs sur un <button> (le clic suffit)', async () => {
      headers()[2].click();
      await fixture.whenStable();
      expect(host.current()).toBe('recap');
    });
  });
});

// Les étapes peuvent apparaître dynamiquement (@if) : contentChildren est un signal, l'en-tête suit.
@Component({
  imports: [Stepper, Step],
  template: `
    <ui-stepper>
      <ui-step value="a" label="A"><ng-template>A</ng-template></ui-step>
      @if (withB()) {
        <ui-step value="b" label="B"><ng-template>B</ng-template></ui-step>
      }
    </ui-stepper>
  `,
})
class DynamicHost {
  readonly withB = signal(false);
}

describe('Stepper — étapes dynamiques', () => {
  it('une étape ajoutée apparaît dans l\'en-tête', async () => {
    const fixture = TestBed.createComponent(DynamicHost);
    await fixture.whenStable();
    const count = () => (fixture.nativeElement as HTMLElement).querySelectorAll('.ui-stepper-header').length;
    expect(count()).toBe(1);
    fixture.componentInstance.withB.set(true);
    await fixture.whenStable();
    expect(count()).toBe(2);
  });
});
