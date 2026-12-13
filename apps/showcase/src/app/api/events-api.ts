import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { EventDetail, EventSummary } from '../models/event';
import { RegistrationRequest, RegistrationResponse } from '../models/registration';

/** Accès à l'API Event Hub. De vraies requêtes HttpClient (servies en dev par `mockApiInterceptor`). */
@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly http = inject(HttpClient);

  /** La liste, filtrée CÔTÉ SERVEUR sur le titre quand `query` n'est pas vide. */
  list(query = ''): Observable<EventSummary[]> {
    const q = query.trim();
    return this.http.get<EventSummary[]>('/api/events', q ? { params: { q } } : {});
  }

  /** Ajoute / retire un favori. Le serveur peut refuser : le store annule alors sa mise à jour optimiste. */
  setFavorite(id: string, favorite: boolean): Observable<void> {
    return this.http.patch<void>(`/api/events/${encodeURIComponent(id)}/favorite`, { favorite });
  }

  get(id: string): Observable<EventDetail> {
    return this.http.get<EventDetail>(`/api/events/${encodeURIComponent(id)}`);
  }

  /** Vrai si cet email est déjà inscrit (sert au validateur asynchrone de l'étape Participant). */
  isEmailTaken(email: string): Observable<boolean> {
    return this.http
      .get<{ taken: boolean }>('/api/registrations/check-email', { params: { email } })
      .pipe(map((response) => response.taken));
  }

  register(request: RegistrationRequest): Observable<RegistrationResponse> {
    return this.http.post<RegistrationResponse>(
      `/api/events/${encodeURIComponent(request.eventId)}/registrations`,
      request,
    );
  }
}
