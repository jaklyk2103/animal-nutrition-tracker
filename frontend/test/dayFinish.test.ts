import { describe, it, expect, afterEach } from 'vitest';
import {
  dayFinishedOn,
  isDayFinished,
  effectiveDate,
  finishDay,
  undoFinishDay,
  detectInitialDayFinishedOn,
  nextLocalDateString,
} from '../src/dayFinish';
import { localDateString } from '../src/api/client';

const STORAGE_KEY = 'animal-nutrition-tracker:dayFinishedOn';

describe('nextLocalDateString', () => {
  it('returns the next calendar day', () => {
    expect(nextLocalDateString('2026-08-17')).toBe('2026-08-18');
  });

  it('rolls over month and year boundaries', () => {
    expect(nextLocalDateString('2026-08-31')).toBe('2026-09-01');
    expect(nextLocalDateString('2026-12-31')).toBe('2027-01-01');
  });
});

describe('detectInitialDayFinishedOn', () => {
  it('returns the stored date string', () => {
    expect(detectInitialDayFinishedOn({ getItem: () => '2026-08-17' })).toBe('2026-08-17');
  });

  it('returns null when nothing is stored', () => {
    expect(detectInitialDayFinishedOn({ getItem: () => null })).toBeNull();
  });
});

describe('day finish state', () => {
  afterEach(() => {
    undoFinishDay();
  });

  it('is inactive by default, with the effective date being today', () => {
    expect(isDayFinished.value).toBe(false);
    expect(effectiveDate.value).toBe(localDateString());
  });

  it('finishDay activates the mode and shifts the effective date to tomorrow', () => {
    finishDay();
    expect(isDayFinished.value).toBe(true);
    expect(effectiveDate.value).toBe(nextLocalDateString(localDateString()));
  });

  it('finishDay persists today to localStorage', () => {
    finishDay();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(localDateString());
  });

  it('undoFinishDay deactivates the mode and clears localStorage', () => {
    finishDay();
    undoFinishDay();
    expect(isDayFinished.value).toBe(false);
    expect(effectiveDate.value).toBe(localDateString());
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('a value stored on a previous day does not activate the mode', () => {
    dayFinishedOn.value = '2020-01-01';
    expect(isDayFinished.value).toBe(false);
    expect(effectiveDate.value).toBe(localDateString());
  });
});
