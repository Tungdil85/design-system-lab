import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { EventDetail, EventSummary } from '../models/event';
import { RegistrationRequest, RegistrationResponse } from '../models/registration';

/** Accès à l'API Event Hub. De vraies requêtes HttpClient (servies en dev par `mockApiInterceptor`). */
@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly http = inject(HttpClient);

  list(): Observable<EventSummary[]> {
    return this.http.get<EventSummary[]>('/api/events');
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
