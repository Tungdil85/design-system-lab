import { DestroyRef, Directive, OnInit, booleanAttribute, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroupDirective, NgControl, NgForm } from '@angular/forms';
import { EMPTY, Observable, merge } from 'rxjs';

export type InputTextSize = 'small' | 'large';

@Directive({
  selector: 'input[uiInputText]',
  host: {
    class: 'ui-inputtext',
    '[class.ui-inputtext-fluid]': 'fluid()',
    '[class.ui-inputtext-sm]': 'uiSize() === "small"',
    '[class.ui-inputtext-lg]': 'uiSize() === "large"',
    '[class.ui-invalid]': 'isInvalid()',
    // `|| null` : attribut ABSENT quand le champ est valide (pas aria-invalid="false").
    '[attr.aria-invalid]': 'isInvalid() || null',
  },
})
export class InputText implements OnInit {
  /** `uiSize` et pas `size` : `size` est déjà un attribut natif de <input> (largeur en caractères). */
  readonly uiSize = input<InputTextSize>();
  readonly fluid = input(false, { transform: booleanAttribute });
  /** Force l'état invalide (sinon, il est déduit du formControl s'il y en a un). */
  readonly invalid = input(false, { transform: booleanAttribute });

  /**
   * Le formControl / formControlName / ngModel posé sur CE <input> (`self`), s'il existe (`optional`).
   * NgControl est leur classe parente commune : une seule injection couvre les trois.
   */
  private readonly ngControl = inject(NgControl, { optional: true, self: true });
  private readonly destroyRef = inject(DestroyRef);

  /** Le formulaire parent, s'il y en a un : après soumission, on montre les erreurs même sans touched. */
  private readonly form = inject(FormGroupDirective, { optional: true }) ?? inject(NgForm, { optional: true });
  private readonly submits: Observable<unknown> = this.form?.ngSubmit ?? EMPTY;

  /** Copie en signal de l'état « à montrer en rouge » du contrôle (un FormControl n'est pas un signal). */
  private readonly controlInvalid = signal(false);

  protected readonly isInvalid = computed(() => this.invalid() || this.controlInvalid());

  ngOnInit() {
    // Pas dans le constructeur : avec formControlName, `control` n'est résolu qu'après la création
    // de la directive (il faut le nom + le formGroup parent). En ngOnInit, il est prêt.
    const control = this.ngControl?.control;
    if (!control) return;

    // Même règle que ui-field-error : rouge si invalide ET (touché OU formulaire soumis).
    const sync = () => this.controlInvalid.set(control.invalid && (control.touched || !!this.form?.submitted));
    sync();
    // `events` émet à chaque changement de valeur, statut, touched, pristine… (y compris markAllAsTouched()).
    merge(control.events, this.submits).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sync);
  }
}
