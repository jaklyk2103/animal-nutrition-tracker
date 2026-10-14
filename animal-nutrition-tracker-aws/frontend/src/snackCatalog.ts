export interface SnackDefinition {
  description: string;
  kcalPerPiece: number;
}

export const SNACK_CATALOG: SnackDefinition[] = [
  { description: 'wątrobka', kcalPerPiece: 6 },
  { description: 'perliczka', kcalPerPiece: 4 },
  { description: 'dentabite', kcalPerPiece: 2 },
];

export function kcalPerPieceFor(description: string): number {
  return SNACK_CATALOG.find((s) => s.description === description)?.kcalPerPiece ?? 0;
}
