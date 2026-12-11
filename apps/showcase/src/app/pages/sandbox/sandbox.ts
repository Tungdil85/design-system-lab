import { Component, computed, signal } from '@angular/core';
import {
  applyEach,
  debounce,
  email,
  form,
  FormField,
  FormRoot,
  hidden,
  maxLength,
  minLength,
  pattern,
  required,
  validateHttp,
} from '@angular/forms/signals';
import { JsonPipe } from '@angular/common';

export interface Companion {
  firstName: string;
  lastName: string;
}

export interface SandboxModel {
  firstName: string;
  email: string;
  ticket: 'standard' | 'etudiant';
  studentCard: string;
  companions: Companion[];
}

export const MAX_COMPANIONS = 3;

/** Prénom que le « serveur » refuse : sert à montrer une erreur serveur posée sur un champ. */
export const SERVER_REJECTED_NAME = 'Erreur';

@Component({
  selector: 'app-sandbox',
  imports: [FormField, FormRoot, JsonPipe],
  templateUrl: './sandbox.html',
  styleUrl: './sandbox.scss',
})
export class Sandbox {
  /** La source de vérité : un simple signal. Le formulaire lit et écrit DEDANS. */
  readonly model = signal<SandboxModel>({
    firstName: '',
    email: '',
    ticket: 'standard',
    studentCard: '',
    companions: [],
  });

  readonly maxCompanions = MAX_COMPANIONS;
  readonly canAddCompanion = computed(() => this.model().companions.length < MAX_COMPANIONS);

  /** Latence du faux serveur (les tests la mettent à 0). */
  serverDelay = 1000;
  /** Dernière inscription acceptée par le serveur (null = rien d'envoyé). */
  readonly sent = signal<SandboxModel | null>(null);

  /**
   * Le schéma : toutes les règles au même endroit (option A — le message est porté par l'erreur).
   * `f` n'est pas une valeur, c'est un « chemin » vers chaque champ.
   */
  readonly form = form(this.model, (f) => {
    required(f.firstName, { message: 'Le prénom est obligatoire.' });
    minLength(f.firstName, 2, { message: '2 caractères minimum.' });
    required(f.email, { message: "L'e-mail est obligatoire." });
    email(f.email, { message: "Format d'e-mail invalide." });

    // Anti-rebond : retarde l'ÉCRITURE dans le modèle depuis l'input (pas la requête elle-même).
    // Comme la requête dépend du modèle, une frappe rapide ne déclenche qu'un seul appel.
    debounce(f.email, 400);

    // Validation serveur. Angular ne la lance QUE si les règles synchrones passent (required + email) :
    // pas d'appel pour un e-mail vide ou mal formé. Pendant l'appel : pending() = true,
    // et valid() comme invalid() valent false.
    validateHttp(f.email, {
      // Un objet requête plutôt qu'une URL concaténée : HttpClient encode le paramètre.
      // Renvoyer undefined = « pas de requête ».
      request: ({ value }) => {
        const email = value().trim();
        return email ? { url: '/api/registrations/check-email', params: { email } } : undefined;
      },
      // Réponse → erreur (ou rien). `kind` pour le code, `message` pour l'affichage.
      onSuccess: (response: { taken: boolean }) =>
        response.taken ? { kind: 'emailTaken', message: 'Cet e-mail est déjà inscrit.' } : undefined,
      // Serveur indisponible : on ne bloque pas l'utilisateur (comme le catchError → null de la phase 1).
      onError: () => undefined,
    });

    // Le champ n'« existe » que pour un billet étudiant. Un champ caché n'est PAS validé
    // (comme disabled / readonly) : pas besoin d'applyWhen, les règles ci-dessous s'éteignent seules.
    // Le template lit hidden() au lieu de refaire le test ; la valeur, elle, reste dans le modèle.
    hidden(f.studentCard, { when: ({ valueOf }) => valueOf(f.ticket) !== 'etudiant' });
    required(f.studentCard, { message: 'La carte étudiante est obligatoire.' });
    pattern(f.studentCard, /^ETU-\d{6}$/, { message: 'Format attendu : ETU-123456.' });

    // Règles « par élément », déclarées UNE fois : elles valent pour chaque accompagnant,
    // y compris ceux ajoutés plus tard (fini le FormGroup recréé à chaque push du FormArray).
    applyEach(f.companions, (companion) => {
      required(companion.firstName, { message: 'Le prénom est obligatoire.' });
      required(companion.lastName, { message: 'Le nom est obligatoire.' });
    });
    // Règle sur la liste elle-même (le pendant de minLength).
    maxLength(f.companions, MAX_COMPANIONS, { message: `${MAX_COMPANIONS} accompagnants maximum.` });
  }, {
    // L'envoi est déclaré UNE fois, avec le formulaire. <form [formRoot]> appelle submit() tout seul.
    // submit() : marque TOUT comme touché → action si valide, onInvalid sinon ; refuse un 2e envoi en cours.
    submission: {
      // Par défaut ('pending'), une vérification async EN COURS ne bloque pas l'envoi.
      // Pour une inscription on veut la réponse du serveur sur l'e-mail d'abord : 'none'.
      ignoreValidators: 'none',
      action: async (f) => {
        const value = f().value();
        await this.fakeServer();
        if (value.firstName.trim() === SERVER_REJECTED_NAME) {
          // Erreur renvoyée par l'action, ciblée sur un champ : elle s'affiche comme n'importe quelle
          // erreur de validation de ce champ, et disparaît quand l'utilisateur modifie la valeur.
          return { kind: 'server', message: 'Ce prénom est refusé par le serveur.', fieldTree: f.firstName };
        }
        this.sent.set(value);
        return undefined;
      },
      // Formulaire invalide : le focus va au premier champ en erreur (errorSummary = erreurs de tout l'arbre).
      onInvalid: (f) => f().errorSummary()[0]?.fieldTree().focusBoundControl(),
    },
  });

  private fakeServer(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, this.serverDelay));
  }

  /** Ajouter = produire un NOUVEAU tableau dans le modèle. La structure du formulaire suit. */
  addCompanion(): void {
    if (!this.canAddCompanion()) return;
    this.model.update((m) => ({ ...m, companions: [...m.companions, { firstName: '', lastName: '' }] }));
  }

  /** Retirer = filtrer le tableau. Pas de removeAt : les champs des autres lignes restent les leurs. */
  removeCompanion(index: number): void {
    this.model.update((m) => ({ ...m, companions: m.companions.filter((_, i) => i !== index) }));
  }

  /** Écrire dans le modèle suffit : les inputs ET la validation suivent. */
  fill(): void {
    this.model.set({
      firstName: 'Ada',
      email: 'ada@lovelace.dev',
      ticket: 'standard',
      studentCard: '',
      companions: [],
    });
  }
}
