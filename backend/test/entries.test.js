import { describe, it, expect } from 'vitest';
import {
  STREAMS,
  isValidStream,
  ValidationError,
  NotFoundError,
  validateEntryPayload,
  emptyData,
  addEntry,
  updateEntry,
  deleteEntry,
  entriesForDate,
  computeSummary,
} from '../src/entries.js';

describe('isValidStream', () => {
  it('accepts all four known streams', () => {
    for (const stream of STREAMS) {
      expect(isValidStream(stream)).toBe(true);
    }
  });

  it('rejects unknown streams', () => {
    expect(isValidStream('not-a-stream')).toBe(false);
  });
});

describe('validateEntryPayload', () => {
  it('requires description and amountGrams for food-prepared', () => {
    const cleaned = validateEntryPayload('food-prepared', {
      description: 'Chicken pate',
      amountGrams: 50,
    });
    expect(cleaned).toEqual({ description: 'Chicken pate', amountGrams: 50 });
  });

  it('throws ValidationError when food-prepared is missing description', () => {
    expect(() => validateEntryPayload('food-prepared', { amountGrams: 50 })).toThrow(
      ValidationError
    );
  });

  it('requires only amountGrams for food-eaten', () => {
    const cleaned = validateEntryPayload('food-eaten', { amountGrams: 30 });
    expect(cleaned).toEqual({ amountGrams: 30 });
  });

  it('throws ValidationError for non-positive amountGrams', () => {
    expect(() => validateEntryPayload('food-eaten', { amountGrams: 0 })).toThrow(
      ValidationError
    );
    expect(() => validateEntryPayload('food-eaten', { amountGrams: -5 })).toThrow(
      ValidationError
    );
  });

  it('throws ValidationError for non-numeric amountGrams', () => {
    expect(() => validateEntryPayload('food-eaten', { amountGrams: 'lots' })).toThrow(
      ValidationError
    );
  });

  it('throws ValidationError for unknown stream', () => {
    expect(() => validateEntryPayload('unknown', { amountGrams: 1 })).toThrow(
      ValidationError
    );
  });
});

describe('addEntry / updateEntry / deleteEntry', () => {
  it('adds an entry to the correct stream with id and timestamp', () => {
    const data = emptyData();
    const { data: next, entry } = addEntry(
      data,
      'food-prepared',
      { description: 'Chicken pate', amountGrams: 50 },
      { id: 'id-1', timestamp: '2026-07-27T10:00:00.000Z' }
    );
    expect(entry).toEqual({
      id: 'id-1',
      timestamp: '2026-07-27T10:00:00.000Z',
      description: 'Chicken pate',
      amountGrams: 50,
    });
    expect(next.foodPrepared).toEqual([entry]);
    expect(data.foodPrepared).toEqual([]); // original untouched
  });

  it('updates an existing entry by id', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'food-eaten',
      { amountGrams: 30 },
      { id: 'id-2', timestamp: '2026-07-27T11:00:00.000Z' }
    ));
    const updated = updateEntry(data, 'food-eaten', 'id-2', { amountGrams: 45 });
    expect(updated.foodEaten[0]).toEqual({
      id: 'id-2',
      timestamp: '2026-07-27T11:00:00.000Z',
      amountGrams: 45,
    });
  });

  it('throws NotFoundError updating a missing id', () => {
    const data = emptyData();
    expect(() => updateEntry(data, 'food-eaten', 'missing', { amountGrams: 1 })).toThrow(
      NotFoundError
    );
  });

  it('deletes an existing entry by id', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'fluid-drunk',
      { amountGrams: 20 },
      { id: 'id-3', timestamp: '2026-07-27T12:00:00.000Z' }
    ));
    const next = deleteEntry(data, 'fluid-drunk', 'id-3');
    expect(next.fluidDrunk).toEqual([]);
  });

  it('throws NotFoundError deleting a missing id', () => {
    const data = emptyData();
    expect(() => deleteEntry(data, 'fluid-drunk', 'missing')).toThrow(NotFoundError);
  });
});

describe('entriesForDate', () => {
  it('merges and sorts entries from all streams for the given date', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'food-prepared',
      { description: 'Chicken pate', amountGrams: 50 },
      { id: 'a', timestamp: '2026-07-27T09:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'food-eaten',
      { amountGrams: 30 },
      { id: 'b', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'fluid-poured',
      { description: 'Water', amountGrams: 100 },
      { id: 'c', timestamp: '2026-07-26T08:00:00.000Z' }
    ));

    const result = entriesForDate(data, '2026-07-27');
    expect(result.map((e) => e.id)).toEqual(['a', 'b']);
    expect(result[0].stream).toBe('food-prepared');
    expect(result[1].stream).toBe('food-eaten');
  });
});

describe('computeSummary', () => {
  it('sums foodEaten and fluidDrunk grams per day, sorted descending', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'food-eaten',
      { amountGrams: 30 },
      { id: 'a', timestamp: '2026-07-26T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'food-eaten',
      { amountGrams: 20 },
      { id: 'b', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'fluid-drunk',
      { amountGrams: 15 },
      { id: 'c', timestamp: '2026-07-27T11:00:00.000Z' }
    ));

    const summary = computeSummary(data);
    expect(summary).toEqual([
      { date: '2026-07-27', foodEatenGrams: 20, fluidDrunkGrams: 15 },
      { date: '2026-07-26', foodEatenGrams: 30, fluidDrunkGrams: 0 },
    ]);
  });
});
