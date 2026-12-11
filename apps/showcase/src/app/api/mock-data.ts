import { EventDetail } from '../models/event';

/** Les données de l'API simulée. Les E2E ont leurs propres fixtures (page.route) : ceci ne sert qu'au dev. */
export const MOCK_EVENTS: EventDetail[] = [
  {
    id: 'ng-fr-2027',
    title: 'NG France 2027',
    date: '2027-03-18',
    city: 'Paris',
    prices: { standard: 200, vip: 450 },
    companionPrice: 80,
    workshops: [
      { id: 'signals', title: 'Signals & zoneless', price: 0, remaining: 30 },
      { id: 'forms', title: 'Signal Forms', price: 50, remaining: 12 },
      { id: 'a11y', title: 'Accessibilité', price: 50, remaining: 8 },
      { id: 'nx', title: 'Monorepo Nx', price: 40, remaining: 20 },
      { id: 'ssr', title: 'SSR & hydratation', price: 60, remaining: 0 },
    ],
  },
  {
    id: 'ds-days-2027',
    title: 'Design System Days',
    date: '2027-06-05',
    city: 'Nantes',
    prices: { standard: 150, vip: 320 },
    companionPrice: 60,
    workshops: [
      { id: 'tokens', title: 'Design tokens', price: 0, remaining: 40 },
      { id: 'figma', title: 'De Figma au code', price: 30, remaining: 15 },
      { id: 'testing', title: 'Tests visuels', price: 30, remaining: 0 },
    ],
  },
];

/** Emails « déjà inscrits » : pour essayer le validateur asynchrone à la main. */
export const TAKEN_EMAILS = ['deja@inscrit.fr', 'ada@lovelace.dev'];

/** Un nom de famille qui fait échouer la soumission (500) : pour essayer l'erreur serveur à la main. */
export const SERVER_ERROR_LAST_NAME = 'Erreur';
