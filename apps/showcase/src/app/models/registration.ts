import { TicketType } from './event';

export interface Participant {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
}

export interface Companion {
  name: string;
  email: string;
}

export interface TicketOptions {
  ticket: TicketType | null;
  /** Requis seulement pour un billet étudiant. */
  studentCard?: string;
  workshops: string[];
  diet: string | null;
  companions: Companion[];
}

export interface Billing {
  sameAddress: boolean;
  address?: string;
  zip?: string;
  city?: string;
  country?: string | null;
  /** Requis seulement si une entreprise est renseignée à l'étape Participant. */
  vat?: string;
}

/** Ce qui part au serveur à la confirmation. */
export interface RegistrationRequest {
  eventId: string;
  participant: Participant;
  options: TicketOptions;
  billing: Billing;
  total: number;
}

export interface RegistrationResponse {
  id: string;
}

/** Les 4 étapes, dans l'ordre : c'est aussi le segment d'URL `/events/:eventId/register/:step`. */
export const REGISTRATION_STEPS = ['participant', 'ticket', 'billing', 'summary'] as const;
export type RegistrationStep = (typeof REGISTRATION_STEPS)[number];
