// Les icônes du DS : l'attribut `d` d'un <path>, dessiné dans un carré 24 × 24, rendu en trait.
export const ICONS = {
  'arrow-left': 'M19 12H5M12 19l-7-7 7-7',
  'arrow-right': 'M5 12h14M12 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  times: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  'chevron-down': 'm6 9 6 6 6-6',
} as const;

export type IconName = keyof typeof ICONS;
