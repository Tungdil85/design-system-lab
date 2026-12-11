import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Lumen, provideDsl } from '@dsl/ui';
import { Components } from './components';

describe('Components (page de démo)', () => {
  let fixture: ComponentFixture<Components>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Components],
      providers: [provideDsl({ theme: { preset: Lumen } })],
    }).compileComponents();

    fixture = TestBed.createComponent(Components);
    await fixture.whenStable();
  });

  it('affiche des boutons et des messages', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('ui-button').length).toBeGreaterThan(10);
    expect(el.querySelectorAll('ui-message').length).toBeGreaterThan(10);
  });

  it('chaque bouton sans texte a un nom accessible (aria-label ou <label for>)', () => {
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    const unnamed = buttons.filter((b) => !b.textContent?.trim() && !b.getAttribute('aria-label') && !b.labels?.length);
    expect(unnamed).toEqual([]);
  });

  it('type="submit" soumet le formulaire de démo', async () => {
    const submit = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('form button[type="submit"]');
    submit?.click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Soumissions : 1');
  });
});
