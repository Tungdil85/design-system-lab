import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FloatLabel } from './floatlabel';

// Le flottement lui-même est 100 % CSS (:focus-within, :has(…:placeholder-shown)) : jsdom ne calcule pas
// ce genre de style, on le vérifie donc dans le navigateur. Ici on teste le CONTRAT : classes, projection,
// et surtout que le <label> reste un vrai label relié au champ (nom accessible, getByLabel en E2E).

@Component({
  imports: [FloatLabel],
  template: `
    <ui-floatlabel [variant]="variant()">
      <input id="email" placeholder=" " />
      <label for="email">Email</label>
    </ui-floatlabel>
    <ui-floatlabel id="default">
      <input id="name" placeholder=" " />
      <label for="name">Nom</label>
    </ui-floatlabel>
  `,
})
class Host {
  readonly variant = signal<'over' | 'on'>('on');
}

describe('FloatLabel', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const floatlabel = el.querySelector('ui-floatlabel') as HTMLElement;
    const update = async (variant: 'over' | 'on') => {
      fixture.componentInstance.variant.set(variant);
      await fixture.whenStable();
    };
    return { el, floatlabel, update };
  };

  it("pose la classe de base ui-floatlabel sur l'hôte", async () => {
    const { floatlabel } = await setup();
    expect(floatlabel.classList).toContain('ui-floatlabel');
  });

  it('vaut over par défaut', async () => {
    const { el } = await setup();
    const byDefault = el.querySelector('#default') as HTMLElement;
    expect(byDefault.classList).toContain('ui-floatlabel-over');
    expect(byDefault.classList).not.toContain('ui-floatlabel-on');
  });

  it('applique la variante demandée, et une seule', async () => {
    const { floatlabel, update } = await setup();
    expect(floatlabel.classList).toContain('ui-floatlabel-on');
    expect(floatlabel.classList).not.toContain('ui-floatlabel-over');

    await update('over');
    expect(floatlabel.classList).toContain('ui-floatlabel-over');
    expect(floatlabel.classList).not.toContain('ui-floatlabel-on');
  });

  it("projette l'input et le label tels quels (enfants directs, ordre conservé)", async () => {
    const { floatlabel } = await setup();
    const children = [...floatlabel.children].map((child) => child.tagName);
    expect(children).toEqual(['INPUT', 'LABEL']);
  });

  it('garde le label relié au champ : le label donne son nom accessible à l\'input', async () => {
    const { el } = await setup();
    const input = el.querySelector('#email') as HTMLInputElement;
    expect(input.labels?.[0]?.textContent).toBe('Email');
  });
});
