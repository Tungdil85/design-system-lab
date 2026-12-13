import { EventDetail } from '../models/event';

/** Les données de l'API simulée. Les E2E ont leurs propres fixtures (page.route) : ceci ne sert qu'au dev. */
/** Un évènement simple : deux ateliers génériques, prix VIP = 2 × standard. */
function simpleEvent(id: string, title: string, date: string, city: string, standard: number): EventDetail {
  return {
    id,
    title,
    date,
    city,
    prices: { standard, vip: standard * 2 },
    companionPrice: Math.round(standard / 2),
    workshops: [
      { id: `${id}-intro`, title: 'Atelier découverte', price: 0, remaining: 25 },
      { id: `${id}-advanced`, title: 'Atelier avancé', price: 40, remaining: 10 },
    ],
  };
}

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
  // Évènements supplémentaires (étape 11) : assez de villes et de titres pour que le filtre ait un sens.
  simpleEvent('angular-lyon', 'Angular Lyon Meetup', '2027-02-10', 'Lyon', 0),
  simpleEvent('a11y-camp', 'A11y Camp', '2027-04-02', 'Paris', 120),
  simpleEvent('front-nantes', 'Front-end Nantes', '2027-04-24', 'Nantes', 90),
  simpleEvent('rxjs-day', 'RxJS Day', '2027-05-14', 'Lyon', 140),
  simpleEvent('css-summit', 'CSS Summit', '2027-07-01', 'Bordeaux', 110),
  simpleEvent('test-fest', 'Test Fest', '2027-09-09', 'Lille', 100),
  simpleEvent('nx-conf-eu', 'Nx Conf Europe', '2027-10-20', 'Paris', 250),
  simpleEvent('ds-meetup-bdx', 'Design System Meetup', '2027-11-05', 'Bordeaux', 0),
];

/** Emails « déjà inscrits » : pour essayer le validateur asynchrone à la main. */
export const TAKEN_EMAILS = ['deja@inscrit.fr', 'ada@lovelace.dev'];

/** Un nom de famille qui fait échouer la soumission (500) : pour essayer l'erreur serveur à la main. */
export const SERVER_ERROR_LAST_NAME = 'Erreur';

/** Un évènement dont l'ajout aux favoris échoue (500) : pour essayer le rollback de la mise à jour optimiste. */
export const FAVORITE_ERROR_EVENT_ID = 'test-fest';
