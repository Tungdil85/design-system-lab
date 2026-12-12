import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RegistrationStep } from '../../models/registration';
import { RegistrationForm } from './registration-form';

/**
 * On n'atteint une étape (même en tapant l'URL) que si toutes les précédentes sont valides.
 * Sinon : redirection vers la PREMIÈRE étape invalide (un UrlTree, pas un `false` : l'utilisateur atterrit
 * quelque part d'utile au lieu de rester sur une page blanche).
 *
 * `inject(RegistrationForm)` fonctionne ici car le guard tourne dans l'injecteur de la route parente,
 * celle qui fournit le service.
 */
export const registrationStepGuard: CanActivateFn = (route) => {
  const form = inject(RegistrationForm);
  const router = inject(Router);

  const eventId = route.parent?.paramMap.get('eventId') ?? '';
  form.start(eventId);

  const step = route.data['step'] as RegistrationStep;
  const firstInvalid = form.firstInvalidStepBefore(step);
  return firstInvalid ? router.createUrlTree(['/events', eventId, 'register-signals', firstInvalid]) : true;
};
