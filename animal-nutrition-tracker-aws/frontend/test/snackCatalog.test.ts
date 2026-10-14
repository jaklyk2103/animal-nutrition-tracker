import { describe, it, expect } from 'vitest';
import { SNACK_CATALOG, kcalPerPieceFor } from '../src/snackCatalog';

describe('SNACK_CATALOG', () => {
  it('lists the three hardcoded snacks with their kcal per piece', () => {
    expect(SNACK_CATALOG).toEqual([
      { description: 'wątrobka', kcalPerPiece: 6 },
      { description: 'perliczka', kcalPerPiece: 4 },
      { description: 'dentabite', kcalPerPiece: 2 },
    ]);
  });
});

describe('kcalPerPieceFor', () => {
  it('looks up kcal per piece by description', () => {
    expect(kcalPerPieceFor('wątrobka')).toBe(6);
    expect(kcalPerPieceFor('dentabite')).toBe(2);
  });

  it('returns 0 for an unknown description', () => {
    expect(kcalPerPieceFor('unknown')).toBe(0);
  });
});
