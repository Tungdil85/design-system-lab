import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button, FloatLabel, Message } from '@dsl/ui';
import { InputText, Select } from '@dsl/ui-signals';
import { EventsStore } from '../../store/events.store';

/**
 * La liste des évènements, chacun avec son lien « S'inscrire » vers le wizard.
 * La page n'a AUCUN état local : elle lit le store et lui délègue chaque changement.
 */
@Component({
  selector: 'app-events-list',
  imports: [Button, DatePipe, FloatLabel, InputText, Message, RouterLink, Select],
  templateUrl: './events-list.html',
  styleUrl: './events-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsList {
  protected readonly store = inject(EventsStore);

  constructor() {
    // Étape 12 : ce chargement partira tout seul depuis withHooks.onInit.
    void this.store.load();
  }

  protected onSearch(event: Event): void {
    this.store.setQuery((event.target as HTMLInputElement).value);
  }
}
