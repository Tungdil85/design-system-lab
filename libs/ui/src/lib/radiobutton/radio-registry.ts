import { Injectable } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/** Ce que le registre a besoin de savoir d'un bouton radio. */
export interface RegisteredRadio {
  /** Le contrôle de formulaire du bouton (lu au moment de l'appel : il n'existe pas encore à la construction). */
  readonly formControl: () => AbstractControl | null;
  /** Remet l'état interne du bouton à jour avec la nouvelle valeur du groupe. */
  readonly syncGroupValue: (value: unknown) => void;
}

/**
 * Le piège du radio : quand un bouton émet sa valeur, Angular met le contrôle à jour SANS rappeler `writeValue`
 * sur les AUTRES boutons du groupe (`emitModelToViewChange: false`). Le navigateur décoche bien l'input natif
 * (même `name`), mais le signal de l'ancien bouton resterait à « coché » : deux ronds pleins à l'écran.
 *
 * Solution (celle d'Angular, `RadioControlRegistry`) : tous les boutons s'inscrivent ici ; quand l'un est choisi,
 * on prévient les autres qui partagent LE MÊME contrôle. Comparer le contrôle (et pas le `name`) évite de mélanger
 * deux formulaires identiques affichés sur la même page.
 */
@Injectable({ providedIn: 'root' })
export class RadioRegistry {
  private readonly radios = new Set<RegisteredRadio>();

  add(radio: RegisteredRadio): void {
    this.radios.add(radio);
  }

  remove(radio: RegisteredRadio): void {
    this.radios.delete(radio);
  }

  /** `source` vient d'être choisi avec `value` : les autres boutons du même contrôle se mettent à jour. */
  select(source: RegisteredRadio, value: unknown): void {
    const control = source.formControl();
    if (!control) return;
    for (const radio of this.radios) {
      if (radio !== source && radio.formControl() === control) radio.syncGroupValue(value);
    }
  }
}
