import { describe, it, expect, afterEach } from 'vitest';
import { setLanguage } from '../src/strings';
import { describeFood, foodDescription, mixFoodGrams, nextMixNumber } from '../src/foodTypes';
import { matchCategory } from '../src/consumptionTotals';
import { computeNutritionSummary } from '../src/nutritionTotals';

describe('foodTypes', () => {
  afterEach(() => setLanguage('en'));

  describe('foodDescription', () => {
    it('stores dry and wet food under their type', () => {
      expect(foodDescription('dry')).toBe('dry');
      expect(foodDescription('wet')).toBe('wet');
    });

    it('stores a mix as the wet/water/dry ratio the totals read, rounded to whole grams', () => {
      expect(foodDescription('mix', { dry: 30, wet: 50, water: 40 })).toBe('mix 50/40/30');
      expect(foodDescription('mix', { dry: 12.4, wet: 49.6, water: 0 })).toBe('mix 50/0/12');
    });

    it('numbers a mix within its day, and numbering starts again at 1 on an empty day', () => {
      expect(foodDescription('mix', { dry: 30, wet: 50, water: 40 }, 2)).toBe('mix 2 50/40/30');
      expect(nextMixNumber([])).toBe(1);
      expect(nextMixNumber(['dry', 'mix 50/40/30'])).toBe(1);
      expect(nextMixNumber(['mix 1 50/40/30', 'wet', 'mix 2 10/0/5'])).toBe(3);
    });

    it.each([
      ['mix 2 50/40/30', 'mix'],
      ['dry', 'dry'],
      ['wet', 'wet'],
      ['mix 50/40/30', 'mix'],
    ])('is read as the right category by the totals: %s', (description, category) => {
      expect(matchCategory(description)).toBe(category);
    });

    it('feeds the calorie estimate the same way a typed ratio did', () => {
      const factors = { kcalPer100gDry: 400, kcalPer100gWet: 100, waterPercentDry: 10, waterPercentWet: 80 };
      const typed = computeNutritionSummary([{ description: 'mieszanka 5/4/3', grams: 120 }], [], [], factors);
      const built = computeNutritionSummary([{ description: foodDescription('mix', { dry: 3, wet: 5, water: 4 }), grams: 120 }], [], [], factors);
      expect(built).toEqual(typed);
      expect(built.calories).toBeGreaterThan(0);
    });
  });

  describe('describeFood', () => {
    it('puts the stored labels in words', () => {
      expect(describeFood('dry')).toBe('Dry food');
      expect(describeFood('wet')).toBe('Wet food');
      expect(describeFood('mix 50/40/30')).toBe('Mix (Dry 30 · Wet 50 · Water 40)');
      expect(describeFood('mix 50/0/30')).toBe('Mix (Dry 30 · Wet 50)');
      expect(describeFood('mix 2 50/40/30')).toBe('Mix 2 (Dry 30 · Wet 50 · Water 40)');
    });

    it('follows the language', () => {
      setLanguage('pl');
      expect(describeFood('dry')).toBe('Sucha karma');
      expect(describeFood('mix 50/40/30')).toBe('Mieszanka (Sucha 30 · Mokra 50 · Woda 40)');
      expect(describeFood('mix 2 50/40/30')).toBe('Mieszanka 2 (Sucha 30 · Mokra 50 · Woda 40)');
    });

    it('leaves labels typed before types existed alone', () => {
      expect(describeFood('Dry food')).toBe('Dry food');
      expect(describeFood('mieszanka 2/1/3')).toBe('mieszanka 2/1/3');
      expect(describeFood('Animonda wet')).toBe('Animonda wet');
    });
  });

  describe('mixFoodGrams', () => {
    it('counts only the parts that are switched on', () => {
      const present = { dry: true, wet: true, water: false };
      expect(mixFoodGrams(present, { dry: '30', wet: '50', water: '40' })).toBe(80);
      expect(mixFoodGrams(present, { dry: '', wet: 'x', water: '' })).toBe(0);
    });
  });
});
