import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Toast, ToastPosition } from './toast';
import { DEFAULT_TOAST_LIFE, ToastService } from './toast.service';

// Étape 5 : ui-toast + ToastService. Critères : pile en signal<Toast[]>, auto-dismiss, région aria-live="polite",
// position top-right par défaut ; le toast est annoncé par un lecteur d'écran.

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    service.clear();
    vi.useRealTimers();
  });

  it('add() empile une notification avec des valeurs par défaut et renvoie son id', () => {
    const id = service.add({ summary: 'Enregistré' });
    expect(service.toasts()).toEqual([
      { id, severity: 'info', summary: 'Enregistré', detail: undefined, life: DEFAULT_TOAST_LIFE, sticky: false },
    ]);
  });

  it('les notifications s\'empilent dans l\'ordre d\'ajout, avec des ids distincts', () => {
    const a = service.add({ summary: 'A' });
    const b = service.add({ summary: 'B', severity: 'error' });
    expect(a).not.toBe(b);
    expect(service.toasts().map((t) => t.summary)).toEqual(['A', 'B']);
  });

  it('toasts est en LECTURE SEULE (pas de .set depuis l\'extérieur)', () => {
    expect('set' in service.toasts).toBe(false);
  });

  it('auto-dismiss : disparaît après life ms, pas avant', () => {
    service.add({ summary: 'Court', life: 1000 });
    vi.advanceTimersByTime(999);
    expect(service.toasts().length).toBe(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts().length).toBe(0);
  });

  it('life par défaut : 3000 ms', () => {
    service.add({ summary: 'Défaut' });
    vi.advanceTimersByTime(DEFAULT_TOAST_LIFE - 1);
    expect(service.toasts().length).toBe(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts().length).toBe(0);
  });

  it('sticky : reste jusqu\'à fermeture manuelle', () => {
    const id = service.add({ summary: 'Collant', sticky: true });
    vi.advanceTimersByTime(60_000);
    expect(service.toasts().length).toBe(1);
    service.remove(id);
    expect(service.toasts().length).toBe(0);
  });

  it('remove() retire seulement la notification visée', () => {
    const a = service.add({ summary: 'A' });
    service.add({ summary: 'B' });
    service.remove(a);
    expect(service.toasts().map((t) => t.summary)).toEqual(['B']);
  });

  it('clear() vide la pile et annule les minuteries', () => {
    service.add({ summary: 'A' });
    service.add({ summary: 'B' });
    service.clear();
    expect(service.toasts()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pause() suspend l\'auto-fermeture, resume() la relance pour une durée complète', () => {
    const id = service.add({ summary: 'Lu', life: 1000 });
    vi.advanceTimersByTime(800);
    service.pause(id);
    vi.advanceTimersByTime(5000);
    expect(service.toasts().length).toBe(1);

    service.resume(id);
    vi.advanceTimersByTime(999);
    expect(service.toasts().length).toBe(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts().length).toBe(0);
  });

  it('resume() sur une notification sticky ne la fait pas expirer', () => {
    const id = service.add({ summary: 'Collant', sticky: true });
    service.resume(id);
    vi.advanceTimersByTime(60_000);
    expect(service.toasts().length).toBe(1);
  });
});

@Component({
  imports: [Toast],
  template: `<ui-toast [position]="position()" />`,
})
class Host {
  readonly position = input<ToastPosition>('top-right');
}

describe('Toast (composant)', () => {
  let fixture: ComponentFixture<Host>;
  let service: ToastService;
  const el = () => fixture.nativeElement as HTMLElement;
  const items = () => Array.from(el().querySelectorAll<HTMLElement>('.ui-toast-item'));
  const render = () => fixture.detectChanges();

  beforeEach(() => {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(Host);
    service = TestBed.inject(ToastService);
    render();
  });

  afterEach(() => {
    service.clear();
    vi.useRealTimers();
  });

  it('la région aria-live="polite" existe DÈS le départ, vide (sinon la 1re annonce est perdue)', () => {
    const region = el().querySelector('.ui-toast-region');
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.getAttribute('aria-label')).toBe('Notifications');
    expect(items()).toEqual([]);
  });

  it('position top-right par défaut', () => {
    expect(el().querySelector('ui-toast')?.classList).toContain('ui-toast-top-right');
    expect(el().querySelector('ui-toast')?.classList).toContain('ui-toast');
  });

  it('position configurable', () => {
    fixture.componentRef.setInput('position', 'bottom-center');
    render();
    expect(el().querySelector('ui-toast')?.classList).toContain('ui-toast-bottom-center');
    expect(el().querySelector('ui-toast')?.classList).not.toContain('ui-toast-top-right');
  });

  it('affiche le summary, le detail et la severity de chaque notification', () => {
    service.add({ severity: 'success', summary: 'Inscription envoyée', detail: 'Un email de confirmation arrive.' });
    render();
    const [item] = items();
    expect(item.classList).toContain('ui-toast-success');
    expect(item.classList).toContain('ui-toast-item');
    expect(item.querySelector('.ui-toast-summary')?.textContent).toBe('Inscription envoyée');
    expect(item.querySelector('.ui-toast-detail')?.textContent).toBe('Un email de confirmation arrive.');
  });

  it('pas de paragraphe detail vide', () => {
    service.add({ summary: 'Sans détail' });
    render();
    expect(items()[0].querySelector('.ui-toast-detail')).toBeNull();
  });

  it('le texte est DANS la région live (c\'est ce qui le fait annoncer)', () => {
    service.add({ summary: 'Annoncé' });
    render();
    expect(el().querySelector('[aria-live="polite"]')?.textContent).toContain('Annoncé');
  });

  it('le bouton fermer est nommé, de type button, et retire la notification', () => {
    service.add({ summary: 'À fermer', sticky: true });
    render();
    const close = items()[0].querySelector('button') as HTMLButtonElement;
    expect(close.type).toBe('button');
    expect(close.getAttribute('aria-label')).toBe('Fermer la notification');
    close.click();
    render();
    expect(items()).toEqual([]);
  });

  it('auto-dismiss visible à l\'écran', () => {
    service.add({ summary: 'Éphémère', life: 500 });
    render();
    expect(items().length).toBe(1);
    vi.advanceTimersByTime(500);
    render();
    expect(items().length).toBe(0);
  });

  it('survol : la notification ne disparaît pas tant que la souris est dessus', () => {
    service.add({ summary: 'Survolée', life: 500 });
    render();
    items()[0].dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(5000);
    render();
    expect(items().length).toBe(1);

    items()[0].dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(500);
    render();
    expect(items().length).toBe(0);
  });

  it('focus clavier dans la notification : même pause (WCAG 2.2.1)', () => {
    service.add({ summary: 'Focus', life: 500 });
    render();
    items()[0].querySelector('button')?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    vi.advanceTimersByTime(5000);
    render();
    expect(items().length).toBe(1);
  });

  it('plusieurs notifications s\'empilent dans l\'ordre', () => {
    service.add({ summary: '1' });
    service.add({ summary: '2', severity: 'warn' });
    render();
    expect(items().map((i) => i.querySelector('.ui-toast-summary')?.textContent)).toEqual(['1', '2']);
  });
});
