import { expect, Locator, Page } from '@playwright/test';
import { E2E_EVENT } from './api-mock';

export interface ParticipantData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
}

export const ADA: ParticipantData = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@exemple.fr',
  phone: '06 12 34 56 78',
};

/**
 * Page Object du wizard. UNIQUEMENT des sélecteurs accessibles (rôle, label, texte) : si un champ n'est pas
 * trouvable par son label, c'est un bug d'accessibilité — et la même suite doit passer en phase 2 et 3,
 * quand tout le code du formulaire aura changé.
 */
export class RegistrationPage {
  constructor(readonly page: Page) {}

  url(step = 'participant') {
    return `/events/${E2E_EVENT.id}/register/${step}`;
  }

  async goto(step = 'participant') {
    await this.page.goto(this.url(step));
  }

  async expectStep(step: string) {
    await expect(this.page).toHaveURL(new RegExp(`/register/${step}$`));
  }

  heading(name: string) {
    return this.page.getByRole('heading', { level: 2, name });
  }

  field(label: string) {
    return this.page.getByLabel(label, { exact: true });
  }

  button(name: string) {
    return this.page.getByRole('button', { name, exact: true });
  }

  errors() {
    return this.page.getByText('Ce champ est requis');
  }

  // --- Navigation ---------------------------------------------------------------------
  async next() {
    await this.button('Suivant').click();
  }

  async back() {
    await this.button('Précédent').click();
  }

  // --- Étape 1 ------------------------------------------------------------------------
  async fillParticipant(data: ParticipantData = ADA) {
    await this.field('Prénom').fill(data.firstName);
    await this.field('Nom').fill(data.lastName);
    await this.field('Email').fill(data.email);
    await this.field('Téléphone').fill(data.phone);
    if (data.company) await this.field('Entreprise (optionnel)').fill(data.company);
  }

  // --- Étape 2 ------------------------------------------------------------------------
  ticket(name: 'Standard' | 'VIP' | 'Étudiant') {
    return this.page.getByRole('radio', { name: new RegExp(`^${name} —`) });
  }

  workshop(title: string) {
    return this.page.getByRole('checkbox', { name: new RegExp(`^${title} —`) });
  }

  async chooseDiet(label: string) {
    await this.page.getByRole('combobox', { name: 'Régime alimentaire (optionnel)' }).click();
    await this.page.getByRole('option', { name: label }).click();
  }

  companion(index: number): Locator {
    return this.page.getByRole('group', { name: `Accompagnant ${index}` });
  }

  async addCompanion(name: string, email: string) {
    await this.button('Ajouter un accompagnant').click();
    const count = await this.page.getByRole('group', { name: /^Accompagnant \d$/ }).count();
    const group = this.companion(count);
    await group.getByLabel('Nom', { exact: true }).fill(name);
    await group.getByLabel('Email', { exact: true }).fill(email);
  }

  // --- Étape 3 ------------------------------------------------------------------------
  async fillBilling() {
    await this.field('Adresse').fill('10 rue de la République');
    await this.field('Code postal').fill('69002');
    await this.field('Ville').fill('Lyon');
  }

  // --- Étape 4 ------------------------------------------------------------------------
  total() {
    return this.page.getByRole('row', { name: /^Total/ });
  }

  cgu() {
    return this.page.getByRole('checkbox', { name: "J'accepte les conditions générales de vente" });
  }

  confirmButton() {
    return this.button("Confirmer l'inscription");
  }

  toasts() {
    return this.page.getByRole('region', { name: 'Notifications' });
  }

  /** Raccourci : les 3 premières étapes valides, jusqu'au récapitulatif. */
  async completeUpToSummary(data: ParticipantData = ADA) {
    await this.goto();
    await this.fillParticipant(data);
    await this.next();
    await this.expectStep('ticket');
    await this.ticket('Standard').check();
    await this.next();
    await this.expectStep('billing');
    await this.fillBilling();
    await this.next();
    await this.expectStep('summary');
  }
}
