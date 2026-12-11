import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Message } from '@dsl/ui';
import { EventSummary } from '../../models/event';

/** La liste des évènements, chacun avec son lien « S'inscrire » vers le wizard. */
@Component({
  selector: 'app-events-list',
  imports: [DatePipe, Message, RouterLink],
  templateUrl: './events-list.html',
  styleUrl: './events-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsList {
  /** httpResource : la requête part toute seule, et value / isLoading / error sont des signaux. */
  protected readonly events = httpResource<EventSummary[]>(() => '/api/events', { defaultValue: [] });
}
