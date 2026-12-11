import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  contentChildren,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  viewChild,
  viewChildren,
} from '@angular/core';
import { ICONS } from '../icons/icons';
import { Step } from './step';

let nextId = 0;

/** Ce que le `<ng-template>` d'une étape reçoit : `let-next="next"`, `let-prev="prev"`… */
export interface StepContext {
  /** La valeur de l'étape affichée. */
  $implicit: unknown;
  next: () => void;
  prev: () => void;
  activate: (value: unknown) => void;
  first: boolean;
  last: boolean;
}

/**
 * Assistant en plusieurs étapes (version simplifiée du Stepper d'Optimus).
 *
 * - `[(value)]` = l'étape courante (`model()` : lecture ET écriture par le parent).
 * - Les étapes sont des `<ui-step>` lus avec `contentChildren()` (un signal : si une étape apparaît, l'en-tête suit).
 * - `linear` : on ne peut cliquer une étape de l'en-tête que si toutes les précédentes sont `completed`.
 *   Les actions `next` / `prev` du contenu, elles, passent toujours : c'est à l'app de valider avant d'avancer.
 */
@Component({
  selector: 'ui-stepper',
  imports: [NgTemplateOutlet],
  templateUrl: './stepper.html',
  styleUrl: './stepper.scss',
  host: { class: 'ui-stepper' },
})
export class Stepper {
  readonly value = model<unknown>();
  readonly linear = input(false, { transform: booleanAttribute });
  /** Nom de la navigation des étapes, pour les lecteurs d'écran. */
  readonly ariaLabel = input('Étapes');

  protected readonly steps = contentChildren(Step);
  private readonly headers = viewChildren<ElementRef<HTMLButtonElement>>('header');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly injector = inject(Injector);

  protected readonly checkIcon = ICONS.check;
  private readonly uid = `ui-stepper-${nextId++}`;
  protected headerId(index: number) {
    return `${this.uid}-header-${index}`;
  }
  protected readonly panelId = `${this.uid}-panel`;

  /** L'étape active : la valeur demandée si elle existe, sinon la première. */
  protected readonly activeIndex = computed(() => {
    const value = this.value();
    const index = this.steps().findIndex((step) => step.value() === value);
    return index === -1 && this.steps().length ? 0 : index;
  });
  protected readonly activeStep = computed(() => this.steps()[this.activeIndex()] ?? null);

  /** Le contexte passé au template de l'étape. Les fonctions sont créées une fois (références stables). */
  private readonly actions = {
    next: () => this.go(this.activeIndex() + 1),
    prev: () => this.go(this.activeIndex() - 1),
    activate: (value: unknown) => this.go(this.steps().findIndex((step) => step.value() === value)),
  };
  protected readonly context = computed<StepContext>(() => ({
    $implicit: this.activeStep()?.value(),
    ...this.actions,
    first: this.activeIndex() === 0,
    last: this.activeIndex() === this.steps().length - 1,
  }));

  /** Une étape est cliquable dans l'en-tête si elle n'est pas désactivée et, en linéaire, si tout ce qui précède est fait. */
  protected isReachable(index: number): boolean {
    const steps = this.steps();
    if (steps[index]?.disabled()) return false;
    if (!this.linear() || index <= this.activeIndex()) return true;
    return steps.slice(0, index).every((step) => step.completed());
  }

  /** Clic dans l'en-tête : le focus reste sur l'en-tête. */
  protected selectFromHeader(index: number) {
    if (this.isReachable(index)) this.value.set(this.steps()[index].value());
  }

  /**
   * Navigation depuis le contenu (boutons Suivant / Précédent) : le bouton cliqué DISPARAÎT avec l'ancienne
   * étape, le focus serait perdu (retour au <body>). On le place donc sur le nouveau panneau, qui est nommé
   * par son en-tête : le lecteur d'écran annonce « Billet, région ».
   */
  private go(index: number) {
    const step = this.steps()[index];
    if (!step || index === this.activeIndex()) return;
    this.value.set(step.value());
    afterNextRender(() => this.panel()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Flèches gauche / droite, Home / End : déplacent le focus entre les en-têtes cliquables (sans activer). */
  protected onHeaderKeydown(event: KeyboardEvent, index: number) {
    const enabled = this.steps()
      .map((_, i) => i)
      .filter((i) => this.isReachable(i));
    const position = enabled.indexOf(index);
    const target = {
      ArrowRight: enabled[position + 1],
      ArrowLeft: enabled[position - 1],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    this.headers()[target]?.nativeElement.focus();
  }
}
