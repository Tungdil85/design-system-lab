import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Button, Checkbox, FieldError, FloatLabel, InputText, RadioButton, Select } from '@dsl/ui';
import { TicketType } from '../../../models/event';
import { focusFirstInvalid } from '../focus-first-invalid';
import { DIETS, showErrors, TICKET_LABELS } from '../options';
import { STUDENT_DISCOUNT } from '../price';
import { MAX_COMPANIONS, MAX_WORKSHOPS, RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/**
 * Étape 2 : billet et options. Exerce le champ CONDITIONNEL (carte étudiante), le validateur DE GROUPE
 * (3 ateliers max) et le TABLEAU DYNAMIQUE (accompagnants, FormArray).
 */
@Component({
  selector: 'app-ticket-step',
  imports: [Button, Checkbox, CurrencyPipe, FieldError, FloatLabel, InputText, RadioButton, ReactiveFormsModule, Select, StepHeading],
  templateUrl: './ticket-step.html',
  styleUrl: '../registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketStep {
  protected readonly registration = inject(RegistrationForm);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  protected readonly group = this.registration.form.controls.ticket;
  protected readonly controls = this.group.controls;
  protected readonly maxWorkshops = MAX_WORKSHOPS;
  protected readonly maxCompanions = MAX_COMPANIONS;
  protected readonly diets = DIETS;

  protected readonly ticketInvalid = showErrors(this.controls.ticket);
  protected readonly workshopsInvalid = showErrors(this.controls.workshops);

  /** Les billets proposés, avec leur prix pour CET évènement. */
  protected readonly tickets = computed(() => {
    const event = this.registration.event();
    if (!event) return [];
    const prices: Record<TicketType, number> = {
      standard: event.prices.standard,
      vip: event.prices.vip,
      student: event.prices.standard * (1 - STUDENT_DISCOUNT),
    };
    return (Object.keys(TICKET_LABELS) as TicketType[]).map((value) => ({
      value,
      label: TICKET_LABELS[value],
      price: prices[value],
    }));
  });

  /** Le message d'erreur du groupe d'ateliers s'affiche dès la case cochée de trop (pas seulement au blur). */
  protected touchWorkshops() {
    this.controls.workshops.markAsTouched();
  }

  /** Ajout : le focus va dans le nouveau champ « Nom » (sinon l'utilisateur doit le chercher). */
  protected addCompanion() {
    this.registration.addCompanion();
    const index = this.controls.companions.length - 1;
    afterNextRender(() => this.document.getElementById(`companion-name-${index}`)?.focus(), {
      injector: this.injector,
    });
  }

  /** Retrait : le bouton cliqué disparaît ; le focus revient sur « Ajouter un accompagnant ». */
  protected removeCompanion(index: number) {
    this.registration.removeCompanion(index);
    afterNextRender(() => this.document.getElementById('add-companion')?.querySelector('button')?.focus(), {
      injector: this.injector,
    });
  }

  protected back() {
    void this.registration.navigate('participant');
  }

  protected async next() {
    if (await this.registration.isStepValid('ticket')) void this.registration.navigate('billing');
    else focusFirstInvalid(this.host.nativeElement);
  }
}
