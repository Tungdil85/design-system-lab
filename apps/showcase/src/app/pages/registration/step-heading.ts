import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';
import { RegistrationForm } from './registration-form';

/**
 * Le titre d'une étape (`<h2 appStepHeading>`). Après « Suivant » / « Précédent », il reçoit le focus :
 * le lecteur d'écran annonce la nouvelle étape, et Tab repart du haut du nouveau formulaire.
 * `tabindex="-1"` : focusable par le code, mais pas un arrêt de la tabulation.
 */
@Directive({
  selector: '[appStepHeading]',
  host: { tabindex: '-1', class: 'step-heading' },
})
export class StepHeading {
  private readonly form = inject(RegistrationForm);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => {
      if (!this.form.focusHeadingOnArrival) return;
      this.form.focusHeadingOnArrival = false;
      this.element.nativeElement.focus();
    });
  }
}
