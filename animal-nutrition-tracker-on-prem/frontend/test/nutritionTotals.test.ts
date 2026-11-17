import { describe, it, expect } from 'vitest';
import { computeNutritionSummary } from '../src/nutritionTotals';

describe('computeNutritionSummary', () => {
  it('calculates calories and fluids for dry food using the configured factors', () => {
    const result = computeNutritionSummary([{ description: 'Sucha karma', grams: 100 }], []);
    expect(result).toEqual({ calories: 350, fluidMl: 6 });
  });

  it('calculates calories and fluids for wet food using the configured factors', () => {
    const result = computeNutritionSummary([{ description: 'Mokra karma', grams: 100 }], []);
    expect(result).toEqual({ calories: 100, fluidMl: 75 });
  });

  it('splits a mix entry by its recipe ratio, scaled to the grams actually eaten', () => {
    // Mieszanka 30/9/10 -> wet 30, water 9, dry 10 out of 49 total, scaled to 49g eaten.
    const result = computeNutritionSummary([{ description: 'Mieszanka 30/9/10', grams: 49 }], []);
    // wet 30g -> 30kcal, dry 10g -> 35kcal => 65
    // fluid: water 9g + wet 30g*0.75=22.5 + dry 10g*0.06=0.6 => 32.1 -> rounds to 32
    expect(result).toEqual({ calories: 65, fluidMl: 32 });
  });

  it('ignores an index number before the ratio in a mix description', () => {
    const withIndex = computeNutritionSummary([{ description: 'Mieszanka 1 30/9/10', grams: 49 }], []);
    const withoutIndex = computeNutritionSummary([{ description: 'Mieszanka 30/9/10', grams: 49 }], []);
    expect(withIndex).toEqual(withoutIndex);
  });

  it('skips a mix entry whose name does not contain a parseable ratio', () => {
    const result = computeNutritionSummary([{ description: 'Mieszanka', grams: 49 }], []);
    expect(result).toEqual({ calories: 0, fluidMl: 0 });
  });

  it('counts water and any drink as pure fluid with no calories', () => {
    const result = computeNutritionSummary([], [
      { description: 'Woda', grams: 100 },
      { description: 'Bone broth', grams: 25 },
    ]);
    expect(result).toEqual({ calories: 0, fluidMl: 125 });
  });

  it('excludes unmatched food items from calories and fluids', () => {
    const result = computeNutritionSummary([{ description: 'Chicken treat', grams: 15 }], []);
    expect(result).toEqual({ calories: 0, fluidMl: 0 });
  });

  it('returns zero totals when there is nothing logged', () => {
    expect(computeNutritionSummary([], [])).toEqual({ calories: 0, fluidMl: 0 });
  });

  it('sums multiple mix and dry entries with different index numbers and ratios, pinning the formula against the default factors', () => {
    const result = computeNutritionSummary(
      [
        { description: 'Mieszanka 2 31/10/11', grams: 25 },
        { description: 'Sucha', grams: 17 },
        { description: 'Mieszanka 3 28/9/7', grams: 17 },
      ],
      []
    );
    expect(result).toEqual({ calories: 113, fluidMl: 29 });
  });

  it('folds snack kcal into the calorie total without affecting fluids', () => {
    const result = computeNutritionSummary([], [], [{ description: 'wątrobka', pieceCount: 2 }]);
    expect(result).toEqual({ calories: 12, fluidMl: 0 });
  });

  it('supports a fractional piece count for snacks', () => {
    const result = computeNutritionSummary([], [], [{ description: 'dentabite', pieceCount: 0.5 }]);
    expect(result).toEqual({ calories: 1, fluidMl: 0 });
  });

  it('adds snack calories on top of food and drink calories', () => {
    const result = computeNutritionSummary(
      [{ description: 'Sucha karma', grams: 100 }],
      [],
      [{ description: 'perliczka', pieceCount: 1 }]
    );
    expect(result).toEqual({ calories: 354, fluidMl: 6 });
  });

  it('defaults snacks to an empty list', () => {
    const result = computeNutritionSummary([], []);
    expect(result).toEqual({ calories: 0, fluidMl: 0 });
  });

  it('uses the factors of the given animal instead of the defaults', () => {
    const factors = { kcalPer100gDry: 400, kcalPer100gWet: 80, waterPercentDry: 10, waterPercentWet: 80 };
    expect(computeNutritionSummary([{ description: 'Sucha karma', grams: 100 }], [], [], factors)).toEqual({
      calories: 400,
      fluidMl: 10,
    });
    expect(computeNutritionSummary([{ description: 'Mokra karma', grams: 100 }], [], [], factors)).toEqual({
      calories: 80,
      fluidMl: 80,
    });
  });
});
