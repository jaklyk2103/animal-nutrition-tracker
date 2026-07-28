import { describe, it, expect } from 'vitest';
import { strings, type Strings } from '../src/strings';

describe('strings', () => {
  it('provides the nav labels', () => {
    expect(strings.nav.today).toBe('Today');
    expect(strings.nav.history).toBe('History');
  });

  it('provides form labels', () => {
    expect(strings.form.logPrepared).toBe('Log prepared');
    expect(strings.form.logConsumed).toBe('Log consumed');
    expect(strings.form.bowlAndContent).toBe('Bowl + content');
    expect(strings.form.grossWeight).toBe('Gross weight (g)');
    expect(strings.form.amount).toBe('Amount (g)');
  });

  it('provides summary labels', () => {
    expect(strings.summary.food).toBe('Food');
    expect(strings.summary.drink).toBe('Drink');
    expect(strings.summary.noneLogged).toBe('None logged');
  });

  it('Strings type allows any string value at each leaf, not just the literal English text', () => {
    // This assignment only type-checks if Strings correctly widens leaves to `string`.
    const translated: Strings = {
      ...strings,
      nav: { today: 'Dzisiaj', history: 'Historia' },
    };
    expect(translated.nav.today).toBe('Dzisiaj');
  });
});
