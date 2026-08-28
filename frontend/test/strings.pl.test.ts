import { describe, it, expect } from 'vitest';
import { en } from '../src/strings.en';
import { pl } from '../src/strings.pl';

function collectKeyPaths(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'object' && value !== null ? collectKeyPaths(value, path) : [path];
  });
}

describe('strings.pl', () => {
  it('has exactly the same key paths as strings.en', () => {
    expect(collectKeyPaths(pl).sort()).toEqual(collectKeyPaths(en).sort());
  });

  it('every value is a non-empty, translated (non-English-identical) string, except values that are legitimately the same in both languages', () => {
    const sameInBothLanguages = new Set(['units.grams', 'units.kcal', 'units.ml']);
    for (const path of collectKeyPaths(en)) {
      const enValue = path.split('.').reduce((o: any, k) => o[k], en);
      const plValue = path.split('.').reduce((o: any, k) => o[k], pl);
      expect(typeof plValue).toBe('string');
      expect(plValue.length).toBeGreaterThan(0);
      if (!sameInBothLanguages.has(path)) {
        expect(plValue).not.toBe(enValue);
      }
    }
  });
});
