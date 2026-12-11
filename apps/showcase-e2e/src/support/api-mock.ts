import { Page } from '@playwright/test';

/** L'évènement servi aux tests : des prix ronds pour vérifier le total à la main. */
export const E2E_EVENT = {
  id: 'e2e-conf',
  title: 'E2E Conf',
  date: '2027-05-20',
  city: 'Lyon',
  prices: { standard: 200, vip: 450 },
  companionPrice: 80,
  workshops: [
    { id: 'a', title: 'Atelier A', price: 0, remaining: 10 },
    { id: 'b', title: 'Atelier B', price: 50, remaining: 10 },
    { id: 'c', title: 'Atelier C', price: 40, remaining: 10 },
    { id: 'd', title: 'Atelier D', price: 30, remaining: 10 },
    { id: 'e', title: 'Atelier E', price: 20, remaining: 0 },
  ],
};

export interface ApiMockOptions {
  /** Emails que l'API déclare déjà inscrits. */
  takenEmails?: string[];
  /** Statut HTTP de la soumission (500 pour tester l'erreur serveur). */
  registerStatus?: number;
}

export interface ApiMock {
  /** Les corps des POST de soumission reçus, pour vérifier ce que l'app envoie. */
  registrations: unknown[];
}

/**
 * Remplace l'API par des réponses maîtrisées. L'app a un intercepteur « API simulée » pour le dev :
 * `__DSL_NETWORK_API__` le coupe, les requêtes partent alors sur le réseau… où page.route() les intercepte.
 * L'E2E ne dépend donc PAS des données de dev, et chaque test choisit ses réponses.
 */
export async function mockApi(page: Page, options: ApiMockOptions = {}): Promise<ApiMock> {
  const mock: ApiMock = { registrations: [] };
  const taken = (options.takenEmails ?? []).map((email) => email.toLowerCase());

  await page.addInitScript(() => {
    (globalThis as { __DSL_NETWORK_API__?: boolean }).__DSL_NETWORK_API__ = true;
  });

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (request.method() === 'GET' && path === '/api/events') {
      const { id, title, date, city } = E2E_EVENT;
      return route.fulfill({ json: [{ id, title, date, city }] });
    }
    if (request.method() === 'GET' && path === `/api/events/${E2E_EVENT.id}`) {
      return route.fulfill({ json: E2E_EVENT });
    }
    if (request.method() === 'GET' && path === '/api/registrations/check-email') {
      const email = (url.searchParams.get('email') ?? '').toLowerCase();
      return route.fulfill({ json: { taken: taken.includes(email) } });
    }
    if (request.method() === 'POST' && path === `/api/events/${E2E_EVENT.id}/registrations`) {
      mock.registrations.push(request.postDataJSON());
      const status = options.registerStatus ?? 200;
      return status === 200
        ? route.fulfill({ json: { id: 'reg-1' } })
        : route.fulfill({ status, json: { message: 'Erreur serveur' } });
    }
    return route.fulfill({ status: 404, json: {} });
  });

  return mock;
}
