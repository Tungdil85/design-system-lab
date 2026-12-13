import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button, FloatLabel, Message } from '@dsl/ui';
import { InputText, Select } from '@dsl/ui-signals';
import { EventsStore } from '../../store/events.store';

/**
 * La liste des évènements, chacun avec son lien « S'inscrire » vers le wizard.
 * La page n'a AUCUN état local : elle lit le store et lui délègue chaque changement.
 * Elle ne lance même pas le chargement : le store s'en charge dans `withHooks.onInit`.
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

  protected onSearch(event: Event): void {
    this.store.setQuery((event.target as HTMLInputElement).value);
  }
}
