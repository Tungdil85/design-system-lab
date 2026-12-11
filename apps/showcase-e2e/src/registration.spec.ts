import { expect, Locator, Page, test } from '@playwright/test';
import { mockApi } from './support/api-mock';
import { ADA, RegistrationPage } from './support/registration.page';

/**
 * Suite E2E du wizard d'inscription. Elle décrit le COMPORTEMENT attendu : elle doit rester verte,
 * sans modification, après la migration en Signal Forms (phase 2) puis en Signal Store (phase 3).
 */
test.describe("Wizard d'inscription", () => {
  let wizard: RegistrationPage;

  test.beforeEach(async ({ page }) => {
    wizard = new RegistrationPage(page);
  });

  test('1. parcours nominal des 4 étapes jusqu’au toast, prix total vérifié', async ({ page }) => {
    const api = await mockApi(page);
    await wizard.goto();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inscription · E2E Conf');

    await wizard.fillParticipant();
    await wizard.next();

    await wizard.expectStep('ticket');
    await wizard.ticket('Standard').check();
    await wizard.workshop('Atelier A').check(); // inclus
    await wizard.workshop('Atelier B').check(); // 50 €
    await wizard.chooseDiet('Végétarien');
    await wizard.addCompanion('Charles Babbage', 'charles@exemple.fr'); // 80 €
    await wizard.next();

    await wizard.expectStep('billing');
    await wizard.fillBilling();
    await wizard.next();

    await wizard.expectStep('summary');
    await expect(page.getByText('Ada Lovelace')).toBeVisible();
    await expect(page.getByText('Charles Babbage (charles@exemple.fr)')).toBeVisible();
    // 200 (standard) + 50 (atelier B) + 80 (accompagnant) = 330 €
    await expect(wizard.total()).toContainText(/330,00\s€/);

    await wizard.cgu().check();
    await wizard.confirmButton().click();

    await expect(wizard.toasts()).toContainText('Inscription confirmée');
    await expect(page).toHaveURL(/\/events$/);
    expect(api.registrations).toHaveLength(1);
    expect(api.registrations[0]).toMatchObject({ total: 330, participant: { email: ADA.email } });
  });

  test('2. « Suivant » bloqué et erreurs visibles sur une étape invalide', async ({ page }) => {
    await mockApi(page);
    await wizard.goto();

    await wizard.next();

    await wizard.expectStep('participant');
    await expect(wizard.errors()).toHaveCount(4); // prénom, nom, email, téléphone
    await expect(wizard.field('Prénom')).toBeFocused(); // focus sur le premier champ en erreur
    await expect(wizard.field('Prénom')).toHaveAttribute('aria-invalid', 'true');
    // Linéaire : les étapes suivantes ne sont pas atteignables depuis l'en-tête du stepper.
    await expect(page.getByRole('button', { name: /Billet & options/ })).toBeDisabled();

    await wizard.field('Téléphone').fill('123');
    await wizard.field('Téléphone').blur();
    await expect(page.getByText('Numéro invalide')).toBeVisible();
  });

  test('3. email déjà inscrit (réponse mockée) → erreur asynchrone affichée', async ({ page }) => {
    await mockApi(page, { takenEmails: ['deja@inscrit.fr'] });
    await wizard.goto();
    await wizard.fillParticipant({ ...ADA, email: 'deja@inscrit.fr' });
    await wizard.field('Email').blur();

    await expect(page.getByText('Cet email est déjà inscrit à cet évènement')).toBeVisible();
    await wizard.next();
    await wizard.expectStep('participant');

    await wizard.field('Email').fill('libre@exemple.fr');
    await wizard.next();
    await wizard.expectStep('ticket');
  });

  test('4. billet étudiant → n° de carte requis ; autre billet → il disparaît', async ({ page }) => {
    await mockApi(page);
    await wizard.goto();
    await wizard.fillParticipant();
    await wizard.next();

    const card = wizard.field('N° de carte étudiante');
    await expect(card).toBeHidden();

    await wizard.ticket('Étudiant').check();
    await expect(card).toBeVisible();
    await wizard.next();
    await wizard.expectStep('ticket');
    await expect(wizard.errors()).toHaveCount(1);
    await expect(card).toBeFocused();

    await wizard.ticket('Standard').check();
    await expect(card).toBeHidden();
    await wizard.next();
    await wizard.expectStep('billing');
  });

  test('5. ajout / suppression d’accompagnants, 4e atelier refusé', async ({ page }) => {
    await mockApi(page);
    await wizard.goto();
    await wizard.fillParticipant();
    await wizard.next();
    await wizard.ticket('VIP').check();

    // Accompagnants : 3 maximum.
    await wizard.addCompanion('Un', 'un@exemple.fr');
    await wizard.addCompanion('Deux', 'deux@exemple.fr');
    await wizard.addCompanion('Trois', 'trois@exemple.fr');
    await expect(wizard.button('Ajouter un accompagnant')).toBeDisabled();

    await wizard.companion(2).getByRole('button', { name: "Retirer l'accompagnant 2" }).click();
    await expect(page.getByRole('group', { name: /^Accompagnant \d$/ })).toHaveCount(2);
    await expect(wizard.companion(2).getByLabel('Nom', { exact: true })).toHaveValue('Trois');
    await expect(wizard.button('Ajouter un accompagnant')).toBeEnabled();

    // Ateliers : 3 maximum, un atelier complet n'est pas cochable.
    await expect(wizard.workshop('Atelier E')).toBeDisabled();
    for (const title of ['Atelier A', 'Atelier B', 'Atelier C', 'Atelier D']) await wizard.workshop(title).check();
    await expect(page.getByText('3 ateliers maximum')).toBeVisible();
    await wizard.next();
    await wizard.expectStep('ticket');

    await wizard.workshop('Atelier D').uncheck();
    await expect(page.getByText('3 ateliers maximum')).toBeHidden();
    await wizard.next();
    await wizard.expectStep('billing');
  });

  test('6. « même adresse » coché → champs d’adresse désactivés', async ({ page }) => {
    await mockApi(page);
    await wizard.goto();
    await wizard.fillParticipant();
    await wizard.next();
    await wizard.ticket('Standard').check();
    await wizard.next();
    await wizard.expectStep('billing');

    await page.getByRole('checkbox', { name: 'Même adresse que le participant' }).check();
    for (const label of ['Adresse', 'Code postal', 'Ville']) await expect(wizard.field(label)).toBeDisabled();
    await expect(page.getByRole('combobox', { name: 'Pays' })).toBeDisabled();

    await wizard.next();
    await wizard.expectStep('summary');
    await expect(page.getByText('Identique à celle du participant')).toBeVisible();
  });

  test('7. « Précédent » conserve la saisie', async ({ page }) => {
    await mockApi(page);
    await wizard.goto();
    await wizard.fillParticipant({ ...ADA, company: 'ACME' });
    await wizard.next();
    await wizard.ticket('VIP').check();
    await wizard.workshop('Atelier B').check();

    await wizard.back();
    await wizard.expectStep('participant');
    await expect(wizard.field('Prénom')).toHaveValue('Ada');
    await expect(wizard.field('Entreprise (optionnel)')).toHaveValue('ACME');

    await wizard.next();
    await wizard.expectStep('ticket');
    await expect(wizard.ticket('VIP')).toBeChecked();
    await expect(wizard.workshop('Atelier B')).toBeChecked();
  });

  test('8. accès direct à /register/summary sans étapes valides → redirigé', async ({ page }) => {
    await mockApi(page);
    await wizard.goto('summary');
    await wizard.expectStep('participant');

    await wizard.goto('billing');
    await wizard.expectStep('participant');
  });

  test('9. erreur 500 à la soumission → message d’erreur, saisie conservée', async ({ page }) => {
    await mockApi(page, { registerStatus: 500 });
    await wizard.completeUpToSummary();
    await wizard.cgu().check();
    await wizard.confirmButton().click();

    await expect(page.getByRole('alert')).toContainText("L'inscription n'a pas pu être enregistrée");
    await wizard.expectStep('summary');
    await expect(wizard.cgu()).toBeChecked();
    await expect(page.getByText('Ada Lovelace')).toBeVisible();
    await expect(wizard.toasts()).not.toContainText('Inscription confirmée');
  });

  test('10. parcours complet au clavier uniquement', async ({ page }) => {
    await mockApi(page);
    await wizard.goto();
    const keyboard = page.keyboard;

    // Étape 1 : Tab de champ en champ, Entrée pour valider.
    await tabTo(page, wizard.field('Prénom'));
    await keyboard.type(ADA.firstName);
    await keyboard.press('Tab');
    await keyboard.type(ADA.lastName);
    await keyboard.press('Tab');
    await keyboard.type(ADA.email);
    await keyboard.press('Tab');
    await keyboard.type(ADA.phone);
    await keyboard.press('Enter');

    // Étape 2 : le focus est sur le titre ; espace coche le radio, flèche ↓ change d'option.
    await wizard.expectStep('ticket');
    await expect(wizard.heading('Billet & options')).toBeFocused();
    await tabTo(page, wizard.ticket('Standard'));
    await keyboard.press('Space');
    await keyboard.press('ArrowDown');
    await expect(wizard.ticket('VIP')).toBeChecked();
    await tabTo(page, wizard.workshop('Atelier B'));
    await keyboard.press('Space');
    await expect(wizard.workshop('Atelier B')).toBeChecked();
    await tabTo(page, page.getByRole('combobox', { name: 'Régime alimentaire (optionnel)' }));
    await keyboard.press('ArrowDown'); // ouvre la liste
    await keyboard.press('ArrowDown');
    await keyboard.press('Enter');
    await expect(page.getByRole('combobox', { name: 'Régime alimentaire (optionnel)' })).toContainText('Végétalien');
    await tabTo(page, wizard.button('Suivant'));
    await keyboard.press('Enter');

    // Étape 3
    await wizard.expectStep('billing');
    await tabTo(page, wizard.field('Adresse'));
    await keyboard.type('1 place Bellecour');
    await keyboard.press('Tab');
    await keyboard.type('69002');
    await keyboard.press('Tab');
    await keyboard.type('Lyon');
    await keyboard.press('Enter');

    // Étape 4 : VIP 450 + atelier B 50 = 500 €
    await wizard.expectStep('summary');
    await expect(wizard.total()).toContainText(/500,00\s€/);
    await tabTo(page, wizard.cgu());
    await keyboard.press('Space');
    await tabTo(page, wizard.confirmButton());
    await keyboard.press('Enter');

    await expect(wizard.toasts()).toContainText('Inscription confirmée');
    await expect(page).toHaveURL(/\/events$/);
  });
});

/** Appuie sur Tab jusqu'à ce que `target` ait le focus (échoue s'il n'est pas atteignable au clavier). */
async function tabTo(page: Page, target: Locator, maxPresses = 40) {
  for (let i = 0; i < maxPresses; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Élément non atteignable au clavier après ${maxPresses} Tab`);
}
