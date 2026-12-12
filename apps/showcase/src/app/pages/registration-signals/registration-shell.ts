import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { Message, Step, Stepper } from '@dsl/ui';
import { filter, map, startWith } from 'rxjs';
import { RegistrationStep } from '../../models/registration';
import { RegistrationForm } from './registration-form';

/**
 * La coquille du wizard : titre de l'évènement, `ui-stepper`, et l'étape courante (une route enfant).
 *
 * Le stepper ne décide PAS de l'étape : c'est l'URL. Sa valeur suit la route active, et un clic dans son
 * en-tête devient une navigation (que le guard contrôle). Chaque étape affiche le même `<router-outlet>` :
 * seul celui de l'étape active existe.
 */
@Component({
  selector: 'app-registration-shell',
  imports: [Message, RouterLink, RouterOutlet, Step, Stepper],
  templateUrl: './registration-shell.html',
  styleUrl: '../registration/registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationShell {
  protected readonly form = inject(RegistrationForm);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly steps: { id: RegistrationStep; label: string }[] = [
    { id: 'participant', label: 'Participant' },
    { id: 'ticket', label: 'Billet & options' },
    { id: 'billing', label: 'Facturation' },
    { id: 'summary', label: 'Récapitulatif' },
  ];

  /** L'étape de l'URL (le `data.step` de la route enfant active), relue à chaque fin de navigation. */
  protected readonly currentStep = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      // snapshot.firstChild (et pas firstChild.snapshot) : l'arbre des snapshots est complet dès la construction.
      map(() => this.route.snapshot.firstChild?.data['step'] as RegistrationStep | undefined),
    ),
  );

  /** Clic dans l'en-tête du stepper : on navigue, le focus reste sur l'en-tête (comportement du stepper). */
  protected onStepSelected(step: unknown) {
    void this.form.navigate(step as RegistrationStep, { moveFocus: false });
  }
}
