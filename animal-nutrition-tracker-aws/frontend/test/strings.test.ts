import { describe, it, expect, afterEach } from 'vitest';
import { strings, setLanguage, currentLanguage, detectInitialLanguage, type Strings } from '../src/strings';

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

  afterEach(() => {
    setLanguage('en');
  });

  it('setLanguage("pl") switches strings to Polish and updates currentLanguage', () => {
    setLanguage('pl');
    expect(currentLanguage.value).toBe('pl');
    expect(strings.nav.today).toBe('Dzisiaj');
    expect(strings.roles.prepared).toBe('Przygotowane');
  });

  it('setLanguage("en") restores English strings after switching to Polish', () => {
    setLanguage('pl');
    setLanguage('en');
    expect(currentLanguage.value).toBe('en');
    expect(strings.nav.today).toBe('Today');
    expect(strings.roles.prepared).toBe('Prepared');
  });

  it('persists the language choice to localStorage', () => {
    setLanguage('pl');
    expect(localStorage.getItem('animal-nutrition-tracker:language')).toBe('pl');
  });
});

describe('detectInitialLanguage', () => {
  it('defaults to English when there is no saved preference and the browser locale is not Polish', () => {
    expect(detectInitialLanguage({ getItem: () => null }, 'en-US')).toBe('en');
  });

  it('defaults to Polish when there is no saved preference and the browser locale is Polish', () => {
    expect(detectInitialLanguage({ getItem: () => null }, 'pl-PL')).toBe('pl');
  });

  it('prefers the saved localStorage preference over the browser locale', () => {
    expect(detectInitialLanguage({ getItem: () => 'pl' }, 'en-US')).toBe('pl');
  });

  it('falls back to the browser locale when the saved value is not a recognized language', () => {
    expect(detectInitialLanguage({ getItem: () => 'fr' }, 'en-US')).toBe('en');
  });
});
