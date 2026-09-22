import { describe, it, expect } from 'vitest';
import {
  ROLES,
  SNACK_DESCRIPTIONS,
  isValidRole,
  isValidType,
  isValidTimestamp,
  toLocalDateString,
  ValidationError,
  NotFoundError,
  emptyData,
  recentLabels,
  validateEntryPayload,
  addEntry,
  updateEntry,
  deleteEntry,
  entriesForDate,
  computeSummary,
  type Data,
} from '../src/entries';

describe('isValidRole / isValidType', () => {
  it('accepts prepared and consumed', () => {
    for (const role of ROLES) {
      expect(isValidRole(role)).toBe(true);
    }
  });

  it('rejects unknown roles', () => {
    expect(isValidRole('not-a-role')).toBe(false);
  });

  it('accepts FOOD, DRINK and SNACK, rejects anything else', () => {
    expect(isValidType('FOOD')).toBe(true);
    expect(isValidType('DRINK')).toBe(true);
    expect(isValidType('SNACK')).toBe(true);
    expect(isValidType('food')).toBe(false);
    expect(isValidType(undefined)).toBe(false);
  });
});

describe('isValidTimestamp', () => {
  it('accepts a valid ISO date string', () => {
    expect(isValidTimestamp('2026-07-29T14:32:00.000Z')).toBe(true);
  });

  it('rejects an unparseable string', () => {
    expect(isValidTimestamp('not-a-date')).toBe(false);
  });

  it('rejects non-string values', () => {
    expect(isValidTimestamp(12345)).toBe(false);
    expect(isValidTimestamp(undefined)).toBe(false);
    expect(isValidTimestamp(null)).toBe(false);
  });
});

describe('toLocalDateString', () => {
  it('shifts a near-midnight-UTC timestamp into the next local day for a positive UTC offset', () => {
    // UTC+2 => Date.prototype.getTimezoneOffset() returns -120
    expect(toLocalDateString('2026-07-28T22:30:00.000Z', -120)).toBe('2026-07-29');
  });

  it('shifts a timestamp into the previous local day for a negative UTC offset', () => {
    // UTC-5 => Date.prototype.getTimezoneOffset() returns 300
    expect(toLocalDateString('2026-07-29T02:00:00.000Z', 300)).toBe('2026-07-28');
  });

  it('matches the raw UTC date when offset is 0', () => {
    expect(toLocalDateString('2026-07-29T10:00:00.000Z', 0)).toBe('2026-07-29');
  });
});

describe('recentLabels', () => {
  it('returns distinct descriptions for the type, most recent first, within the window', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: '2026-07-27T08:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Wet food', nettoWeightGrams: 30 },
      { id: 'b', timestamp: '2026-07-27T20:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 10 },
      { id: 'c', timestamp: '2026-07-27T21:00:00.000Z' }
    ));

    const now = new Date('2026-07-28T00:00:00.000Z');
    expect(recentLabels(data, 'FOOD', now)).toEqual(['Dry food', 'Wet food']);
  });

  it('excludes descriptions outside the window', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Stale food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: '2026-07-25T08:00:00.000Z' }
    ));
    const now = new Date('2026-07-28T00:00:00.000Z');
    expect(recentLabels(data, 'FOOD', now, 24)).toEqual([]);
  });

  it('filters by type', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'DRINK', description: 'Water', nettoWeightGrams: 100 },
      { id: 'a', timestamp: '2026-07-27T08:00:00.000Z' }
    ));
    const now = new Date('2026-07-27T09:00:00.000Z');
    expect(recentLabels(data, 'FOOD', now)).toEqual([]);
    expect(recentLabels(data, 'DRINK', now)).toEqual(['Water']);
  });
});

describe('validateEntryPayload', () => {
  const data = emptyData();

  it('accepts a netto prepared entry with free-text description', () => {
    const cleaned = validateEntryPayload(
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      data
    );
    expect(cleaned).toEqual({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 });
  });

  it('rejects missing type', () => {
    expect(() =>
      validateEntryPayload('prepared', { description: 'Dry food', nettoWeightGrams: 50 }, data)
    ).toThrow(ValidationError);
  });

  it('rejects missing/empty description', () => {
    expect(() =>
      validateEntryPayload('prepared', { type: 'FOOD', nettoWeightGrams: 50 }, data)
    ).toThrow(ValidationError);
    expect(() =>
      validateEntryPayload('prepared', { type: 'FOOD', description: '  ', nettoWeightGrams: 50 }, data)
    ).toThrow(ValidationError);
  });

  it('rejects when neither or both weight fields are provided', () => {
    expect(() =>
      validateEntryPayload('prepared', { type: 'FOOD', description: 'Dry food' }, data)
    ).toThrow(ValidationError);
    expect(() =>
      validateEntryPayload(
        'prepared',
        { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 1, grossWeightGrams: 2 },
        data
      )
    ).toThrow(ValidationError);
  });

  it('rejects non-positive weight values', () => {
    expect(() =>
      validateEntryPayload('prepared', { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 0 }, data)
    ).toThrow(ValidationError);
  });

  it('rejects a consumed entry whose description is not a recent label', () => {
    expect(() =>
      validateEntryPayload('consumed', { type: 'FOOD', description: 'Unknown', nettoWeightGrams: 10 }, data)
    ).toThrow(ValidationError);
  });

  it('accepts a consumed entry whose description matches a recent label', () => {
    let withPrepared = emptyData();
    ({ data: withPrepared } = addEntry(
      withPrepared,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: new Date().toISOString() }
    ));
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 10 },
      withPrepared
    );
    expect(cleaned).toEqual({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 10 });
  });

  it('stores a brutto prepared entry as a checkpoint with no nettoWeightGrams', () => {
    const cleaned = validateEntryPayload(
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      data
    );
    expect(cleaned).toEqual({ type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 });
  });

  it('computes nettoWeightGrams for a brutto consumed entry by chaining to the prior gross checkpoint', () => {
    let chainData = emptyData();
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      { id: 'a', timestamp: '2026-07-27T20:00:00.000Z' }
    ));
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 180 },
      chainData,
      { now: new Date('2026-07-28T00:00:00.000Z') }
    );
    expect(cleaned).toEqual({
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 70,
      grossWeightGrams: 180,
    });
  });

  it('chains a second brutto consumed entry off the first consumed checkpoint', () => {
    let chainData = emptyData();
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      { id: 'a', timestamp: '2026-07-27T20:00:00.000Z' }
    ));
    ({ data: chainData } = addEntry(
      chainData,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 70, grossWeightGrams: 180 },
      { id: 'b', timestamp: '2026-07-28T07:00:00.000Z' }
    ));
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 140 },
      chainData,
      { now: new Date('2026-07-28T08:00:00.000Z') }
    );
    expect(cleaned.nettoWeightGrams).toBe(40);
  });

  it('rejects a brutto consumed entry with no prior gross checkpoint', () => {
    let withPrepared = emptyData();
    ({ data: withPrepared } = addEntry(
      withPrepared,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: new Date().toISOString() }
    ));
    expect(() =>
      validateEntryPayload(
        'consumed',
        { type: 'FOOD', description: 'Dry food', grossWeightGrams: 180 },
        withPrepared
      )
    ).toThrow(ValidationError);
  });

  it('rejects a brutto consumed entry that would compute a negative consumption', () => {
    let chainData = emptyData();
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 100 },
      { id: 'a', timestamp: new Date().toISOString() }
    ));
    expect(() =>
      validateEntryPayload(
        'consumed',
        { type: 'FOOD', description: 'Dry food', grossWeightGrams: 150 },
        chainData
      )
    ).toThrow(ValidationError);
  });

  it('excludes the entry being edited from the chain lookup via excludeId', () => {
    let chainData = emptyData();
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      { id: 'a', timestamp: '2026-07-27T20:00:00.000Z' }
    ));
    ({ data: chainData } = addEntry(
      chainData,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 70, grossWeightGrams: 180 },
      { id: 'b', timestamp: '2026-07-28T07:00:00.000Z' }
    ));
    // Editing entry 'b' itself: excluding it means chaining against 'a' (250), not itself.
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 190 },
      chainData,
      { excludeId: 'b', now: new Date('2026-07-28T08:00:00.000Z') }
    );
    expect(cleaned.nettoWeightGrams).toBe(60);
  });

  it('does not chain to a future gross checkpoint when validating a backdated brutto consumed entry', () => {
    let chainData = emptyData();
    // Prepared checkpoint at 08:00.
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      { id: 'a', timestamp: '2026-07-27T08:00:00.000Z' }
    ));
    // Consumed reading at 10:00, chains to the 08:00 checkpoint (netto 70).
    ({ data: chainData } = addEntry(
      chainData,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 70, grossWeightGrams: 180 },
      { id: 'b', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    // A refill checkpoint logged at 12:00 — a FUTURE point relative to the 11:00 entry below.
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 400 },
      { id: 'c', timestamp: '2026-07-27T12:00:00.000Z' }
    ));
    // Backdated consumed entry at 11:00 should chain to the 10:00/180g reading, not the 12:00/400g refill.
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 140 },
      chainData,
      { entryTimestamp: '2026-07-27T11:00:00.000Z', now: new Date('2026-07-27T11:00:00.000Z') }
    );
    expect(cleaned.nettoWeightGrams).toBe(40);
  });

  it('rejects a backdated brutto consumed entry whose only valid predecessor makes the computation negative, instead of silently chaining to a future checkpoint', () => {
    let chainData = emptyData();
    // Consumed reading at 10:00 with gross 180g.
    ({ data: chainData } = addEntry(
      chainData,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 70, grossWeightGrams: 180 },
      { id: 'b', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    // A refill checkpoint at 12:00 — future relative to the backdated 11:00 entry below.
    ({ data: chainData } = addEntry(
      chainData,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 400 },
      { id: 'c', timestamp: '2026-07-27T12:00:00.000Z' }
    ));
    // Backdated entry at 11:00, gross 350g: chaining to the future 400g checkpoint would
    // wrongly compute 50g; the correct predecessor is the 10:00/180g reading, and 350 > 180
    // must be rejected as a negative computed consumption.
    expect(() =>
      validateEntryPayload(
        'consumed',
        { type: 'FOOD', description: 'Dry food', grossWeightGrams: 350 },
        chainData,
        { entryTimestamp: '2026-07-27T11:00:00.000Z', now: new Date('2026-07-27T11:00:00.000Z') }
      )
    ).toThrow(ValidationError);
  });

  it('allows editing a consumed entry (excludeId, unchanged description) even when its timestamp is far outside the recency window', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Ancient food', nettoWeightGrams: 10 },
      { id: 'old', timestamp: '2020-01-01T00:00:00.000Z' }
    ));
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'FOOD', description: 'Ancient food', nettoWeightGrams: 25 },
      data,
      { excludeId: 'old', now: new Date('2026-07-28T00:00:00.000Z') }
    );
    expect(cleaned).toEqual({ type: 'FOOD', description: 'Ancient food', nettoWeightGrams: 25 });
  });

  it('accepts a consumed snack entry with a whole pieceCount, without requiring a recent label', () => {
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 1 },
      data
    );
    expect(cleaned).toEqual({ type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 1 });
  });

  it('accepts a fractional pieceCount for a snack entry', () => {
    const cleaned = validateEntryPayload(
      'consumed',
      { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 0.5 },
      data
    );
    expect(cleaned.pieceCount).toBe(0.5);
  });

  it('rejects a snack entry with role=prepared', () => {
    expect(() =>
      validateEntryPayload(
        'prepared',
        { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 1 },
        data
      )
    ).toThrow(ValidationError);
  });

  it('rejects a snack entry whose description is not in the snack catalog', () => {
    expect(() =>
      validateEntryPayload('consumed', { type: 'SNACK', description: 'Unknown treat', pieceCount: 1 }, data)
    ).toThrow(ValidationError);
  });

  it('rejects a snack entry with a non-positive pieceCount', () => {
    expect(() =>
      validateEntryPayload(
        'consumed',
        { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 0 },
        data
      )
    ).toThrow(ValidationError);
  });

  it('rejects a snack entry that also sets a weight field', () => {
    expect(() =>
      validateEntryPayload(
        'consumed',
        { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 1, nettoWeightGrams: 5 },
        data
      )
    ).toThrow(ValidationError);
  });

  it('rejects a snack entry missing pieceCount', () => {
    expect(() =>
      validateEntryPayload('consumed', { type: 'SNACK', description: SNACK_DESCRIPTIONS[0] }, data)
    ).toThrow(ValidationError);
  });
});

describe('addEntry / updateEntry / deleteEntry', () => {
  it('adds an entry to the correct role array', () => {
    const data = emptyData();
    const { data: next, entry } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'id-1', timestamp: '2026-07-27T10:00:00.000Z' }
    );
    expect(entry).toEqual({
      id: 'id-1',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 50,
    });
    expect(next.prepared).toEqual([entry]);
    expect(data.prepared).toEqual([]);
  });

  it('updates an existing entry by id, fully replacing its content but keeping id/timestamp', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 30 },
      { id: 'id-2', timestamp: '2026-07-27T11:00:00.000Z' }
    ));
    const updated = updateEntry(data, 'consumed', 'id-2', {
      type: 'FOOD',
      description: 'Dry food',
      grossWeightGrams: 180,
    });
    expect(updated.consumed[0]).toEqual({
      id: 'id-2',
      timestamp: '2026-07-27T11:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      grossWeightGrams: 180,
    });
  });

  it('overrides the timestamp when options.timestamp is provided', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 30 },
      { id: 'id-2', timestamp: '2026-07-27T11:00:00.000Z' }
    ));
    const updated = updateEntry(
      data,
      'consumed',
      'id-2',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 45 },
      { timestamp: '2026-07-27T09:30:00.000Z' }
    );
    expect(updated.consumed[0]).toEqual({
      id: 'id-2',
      timestamp: '2026-07-27T09:30:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 45,
    });
  });

  it('throws NotFoundError updating a missing id', () => {
    const data = emptyData();
    expect(() =>
      updateEntry(data, 'consumed', 'missing', { type: 'FOOD', description: 'x', nettoWeightGrams: 1 })
    ).toThrow(NotFoundError);
  });

  it('deletes an existing entry by id', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'DRINK', description: 'Water', nettoWeightGrams: 20 },
      { id: 'id-3', timestamp: '2026-07-27T12:00:00.000Z' }
    ));
    const next = deleteEntry(data, 'consumed', 'id-3');
    expect(next.consumed).toEqual([]);
  });

  it('throws NotFoundError deleting a missing id', () => {
    const data = emptyData();
    expect(() => deleteEntry(data, 'consumed', 'missing')).toThrow(NotFoundError);
  });
});

describe('entriesForDate', () => {
  it('merges and sorts prepared+consumed entries for the given date, tagged with role', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: '2026-07-27T09:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 30 },
      { id: 'b', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'DRINK', description: 'Water', nettoWeightGrams: 100 },
      { id: 'c', timestamp: '2026-07-26T08:00:00.000Z' }
    ));

    const result = entriesForDate(data, '2026-07-27');
    expect(result.map((e) => e.id)).toEqual(['b', 'a']);
    expect(result[0].role).toBe('consumed');
    expect(result[1].role).toBe('prepared');
  });

  it('buckets entries by local date using tzOffsetMinutes, not the raw UTC date', () => {
    let data = emptyData();
    // Logged at 2026-07-29T00:01 local time in UTC+2 → stored as 2026-07-28T22:01:00.000Z
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: '2026-07-28T22:01:00.000Z' }
    ));

    const utcResult = entriesForDate(data, '2026-07-29');
    expect(utcResult).toEqual([]);

    const localResult = entriesForDate(data, '2026-07-29', -120);
    expect(localResult.map((e) => e.id)).toEqual(['a']);
  });

  it('prefers the explicit day over the timestamp-derived date', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: '2026-08-17T20:13:00.000Z', day: '2026-08-18' }
    ));

    expect(entriesForDate(data, '2026-08-17').map((e) => e.id)).toEqual([]);
    expect(entriesForDate(data, '2026-08-18').map((e) => e.id)).toEqual(['a']);
  });

  it('ignores tzOffsetMinutes for entries carrying an explicit day', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 },
      { id: 'a', timestamp: '2026-08-17T10:00:00.000Z', day: '2026-08-18' }
    ));

    expect(entriesForDate(data, '2026-08-18', -120).map((e) => e.id)).toEqual(['a']);
    expect(entriesForDate(data, '2026-08-17', -120)).toEqual([]);
  });
});

describe('computeSummary', () => {
  it('groups consumed entries by label per day, sorted by grams descending, days sorted descending', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 20 },
      { id: 'a', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 15 },
      { id: 'b', timestamp: '2026-07-27T18:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Wet food', nettoWeightGrams: 70 },
      { id: 'c', timestamp: '2026-07-27T12:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'DRINK', description: 'Water', nettoWeightGrams: 120 },
      { id: 'd', timestamp: '2026-07-27T09:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 42 },
      { id: 'e', timestamp: '2026-07-26T10:00:00.000Z' }
    ));

    const summary = computeSummary(data);
    expect(summary).toEqual([
      {
        date: '2026-07-27',
        food: [
          { description: 'Wet food', grams: 70 },
          { description: 'Dry food', grams: 35 },
        ],
        drink: [{ description: 'Water', grams: 120 }],
        snacks: [],
      },
      {
        date: '2026-07-26',
        food: [{ description: 'Dry food', grams: 42 }],
        drink: [],
        snacks: [],
      },
    ]);
  });

  it('groups by local date when tzOffsetMinutes is provided', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 25 },
      { id: 'a', timestamp: '2026-07-28T22:01:00.000Z' }
    ));

    const utcSummary = computeSummary(data);
    expect(utcSummary[0].date).toBe('2026-07-28');

    const localSummary = computeSummary(data, -120);
    expect(localSummary[0].date).toBe('2026-07-29');
  });

  it('buckets a consumed entry under its explicit day instead of the timestamp date', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 25 },
      { id: 'a', timestamp: '2026-08-17T20:13:00.000Z', day: '2026-08-18' }
    ));

    const summary = computeSummary(data);
    expect(summary).toHaveLength(1);
    expect(summary[0].date).toBe('2026-08-18');
  });

  it('omits prepared entries from the summary entirely', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 200 },
      { id: 'a', timestamp: '2026-07-27T08:00:00.000Z' }
    ));
    const summary = computeSummary(data);
    expect(summary).toEqual([]);
  });

  it('buckets consumed snack entries by label per day, summing pieceCount separately from food/drink', () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 1 },
      { id: 'a', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'SNACK', description: SNACK_DESCRIPTIONS[0], pieceCount: 0.5 },
      { id: 'b', timestamp: '2026-07-27T18:00:00.000Z' }
    ));

    const summary = computeSummary(data);
    expect(summary[0].snacks).toEqual([{ description: SNACK_DESCRIPTIONS[0], pieceCount: 1.5 }]);
    expect(summary[0].food).toEqual([]);
    expect(summary[0].drink).toEqual([]);
  });
});
