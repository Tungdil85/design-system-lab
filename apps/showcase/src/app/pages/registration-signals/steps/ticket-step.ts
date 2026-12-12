import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { Button, FloatLabel } from '@dsl/ui';
import { Checkbox, FieldError, InputText, RadioButton, Select } from '@dsl/ui-signals';
import { TicketType } from '../../../models/event';
import { DIETS, TICKET_LABELS } from '../../registration/options';
import { STUDENT_DISCOUNT } from '../../registration/price';
import { MAX_COMPANIONS, MAX_WORKSHOPS, RegistrationForm } from '../registration-form';
import { StepHeading } from '../step-heading';

/**
 * Étape 2 : billet et options. Exerce le champ CONDITIONNEL (carte étudiante), le validateur DE GROUPE
 * (3 ateliers max) et le TABLEAU DYNAMIQUE (accompagnants, `applyEach`).
 */
@Component({
  selector: 'app-ticket-step',
  imports: [Button, Checkbox, CurrencyPipe, FieldError, FloatLabel, FormField, InputText, RadioButton, Select, StepHeading],
  templateUrl: './ticket-step.html',
  styleUrl: '../../registration/registration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketStep {
  protected readonly registration = inject(RegistrationForm);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  protected readonly fields = this.registration.form.ticket;
  protected readonly maxWorkshops = MAX_WORKSHOPS;
  protected readonly maxCompanions = MAX_COMPANIONS;
  protected readonly diets = DIETS;

  // Plus de `showErrors(control)` pour ticketInvalid / workshopsInvalid : les contrôles de @dsl/ui-signals
  // reçoivent `invalid` et `touched` directement de [formField].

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

  /** L'atelier (titre, prix, places) d'une case : le modèle ne garde que l'id et le booléen. */
  protected workshopOf(id: string) {
    return this.registration.event()?.workshops.find((workshop) => workshop.id === id);
  }

  /** Le message d'erreur du groupe d'ateliers s'affiche dès la case cochée de trop (pas seulement au blur). */
  protected touchWorkshops() {
    this.fields.workshops().markAsTouched();
  }

  /** Ajout : le focus va dans le nouveau champ « Nom » (sinon l'utilisateur doit le chercher). */
  protected addCompanion() {
    this.registration.addCompanion();
    const index = this.registration.companionCount() - 1;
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

  protected async next(event: Event) {
    event.preventDefault();
    if (await this.registration.isStepValid('ticket')) void this.registration.navigate('billing');
    else this.registration.focusFirstInvalid('ticket');
  }
}
