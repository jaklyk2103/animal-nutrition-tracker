import { describe, it, expect } from 'vitest';
import { computeConsumptionTotals } from '../src/consumptionTotals';

describe('computeConsumptionTotals', () => {
  it('sums entries matching each keyword category, case-insensitively', () => {
    const result = computeConsumptionTotals([
      { description: 'Mieszanka warzywna', grams: 10 },
      { description: 'Chicken Mix', grams: 20 },
      { description: 'Sucha karma', grams: 30 },
      { description: 'Dry food', grams: 15 },
      { description: 'Mokra karma', grams: 40 },
      { description: 'Wet food', grams: 25 },
      { description: 'Woda', grams: 100 },
      { description: 'Water bowl', grams: 50 },
    ]);

    expect(result.categoryTotals).toEqual([
      { category: 'mix', grams: 30 },
      { category: 'dry', grams: 45 },
      { category: 'wet', grams: 65 },
      { category: 'water', grams: 150 },
    ]);
    expect(result.other).toEqual([]);
  });

  it('lists non-matching entries separately without summing them together', () => {
    const result = computeConsumptionTotals([
      { description: 'Chicken treat', grams: 15 },
      { description: 'Beef jerky', grams: 25 },
    ]);

    expect(result.categoryTotals).toEqual([]);
    expect(result.other).toEqual([
      { description: 'Chicken treat', grams: 15 },
      { description: 'Beef jerky', grams: 25 },
    ]);
  });

  it('omits categories that have no matching entries', () => {
    const result = computeConsumptionTotals([{ description: 'Sucha karma', grams: 30 }]);

    expect(result.categoryTotals).toEqual([{ category: 'dry', grams: 30 }]);
  });

  it('returns empty results for an empty list', () => {
    expect(computeConsumptionTotals([])).toEqual({ categoryTotals: [], other: [] });
  });
});
