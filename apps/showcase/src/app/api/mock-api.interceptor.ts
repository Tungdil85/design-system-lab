import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, mergeMap, of, throwError, timer } from 'rxjs';
import { EventSummary } from '../models/event';
import { RegistrationRequest } from '../models/registration';
import { FAVORITE_ERROR_EVENT_ID, MOCK_EVENTS, SERVER_ERROR_LAST_NAME, TAKEN_EMAILS } from './mock-data';

/** Les E2E posent ce drapeau (page.addInitScript) : l'app appelle alors le VRAI réseau, que page.route() intercepte. */
declare global {
  var __DSL_NETWORK_API__: boolean | undefined;
}

const LATENCY = 400;

/** Les favoris « côté serveur » (en mémoire, perdus au rechargement). */
const favorites = new Set<string>();

/**
 * API simulée : répond à `/api/*` sans serveur, avec un délai réaliste.
 *
 * Pourquoi un intercepteur et pas des données en dur dans les services ? Les services font de VRAIES requêtes
 * HttpClient : le jour où une vraie API existe, on retire l'intercepteur et rien d'autre ne change. Et les E2E
 * peuvent couper l'intercepteur pour piloter les réponses avec page.route() (email déjà inscrit, erreur 500…).
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (globalThis.__DSL_NETWORK_API__ || !req.url.startsWith('/api/')) return next(req);

  const ok = <T>(body: T) => of(new HttpResponse({ status: 200, body })).pipe(delay(LATENCY));
  // Une erreur HTTP, elle aussi après le délai (un throwError seul partirait immédiatement).
  const fail = (status: number, statusText: string) =>
    timer(LATENCY).pipe(mergeMap(() => throwError(() => new HttpErrorResponse({ status, statusText, url: req.url }))));

  const path = req.url.split('?')[0];

  if (req.method === 'GET' && path === '/api/events') {
    const q = (req.params.get('q') ?? '').trim().toLocaleLowerCase();
    const list: EventSummary[] = MOCK_EVENTS.filter((e) => e.title.toLocaleLowerCase().includes(q)).map(
      ({ id, title, date, city }) => ({ id, title, date, city, favorite: favorites.has(id) }),
    );
    return ok(list);
  }

  const eventMatch = path.match(/^\/api\/events\/([^/]+)$/);
  if (req.method === 'GET' && eventMatch) {
    const event = MOCK_EVENTS.find((e) => e.id === eventMatch[1]);
    return event ? ok(event) : fail(404, 'Not Found');
  }

  const favoriteMatch = path.match(/^\/api\/events\/([^/]+)\/favorite$/);
  if (req.method === 'PATCH' && favoriteMatch) {
    const id = favoriteMatch[1];
    if (id === FAVORITE_ERROR_EVENT_ID) return fail(500, 'Internal Server Error');
    if ((req.body as { favorite: boolean }).favorite) favorites.add(id);
    else favorites.delete(id);
    return ok(null);
  }

  if (req.method === 'GET' && path === '/api/registrations/check-email') {
    const email = (req.params.get('email') ?? '').trim().toLowerCase();
    return ok({ taken: TAKEN_EMAILS.includes(email) });
  }

  const registerMatch = path.match(/^\/api\/events\/([^/]+)\/registrations$/);
  if (req.method === 'POST' && registerMatch) {
    const body = req.body as RegistrationRequest;
    if (body.participant.lastName.trim() === SERVER_ERROR_LAST_NAME) return fail(500, 'Internal Server Error');
    return ok({ id: `reg-${Date.now()}` });
  }

  return fail(404, 'Not Found');
};
