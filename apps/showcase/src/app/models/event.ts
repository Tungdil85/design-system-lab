/** Un évènement tel qu'affiché dans la liste. */
export interface EventSummary {
  id: string;
  title: string;
  /** Date ISO (AAAA-MM-JJ). */
  date: string;
  city: string;
  /** Marqué comme favori par l'utilisateur (étape 12). Absent = false. */
  favorite?: boolean;
}

export type TicketType = 'standard' | 'vip' | 'student';

export interface Workshop {
  id: string;
  title: string;
  /** Prix en euros ; 0 = inclus. */
  price: number;
  /** Places restantes ; 0 = complet (case désactivée). */
  remaining: number;
}

/** Le détail d'un évènement : tout ce dont le wizard a besoin pour s'afficher et calculer le prix. */
export interface EventDetail extends EventSummary {
  prices: Record<'standard' | 'vip', number>;
  /** Prix d'un accompagnant. */
  companionPrice: number;
  workshops: Workshop[];
}
