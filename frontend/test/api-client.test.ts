import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  getEntries,
  getSummary,
  createEntry,
  updateEntry,
  deleteEntry,
  localDateString,
} from '../src/api/client';

function mockFetchOnce(body: unknown, { status = 200 }: { status?: number } = {}) {
  global.fetch = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('api client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('getEntries calls GET /entries with no date by default', async () => {
    mockFetchOnce([{ id: '1' }]);
    const result = await getEntries();
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/entries$/), expect.any(Object));
    expect(result).toEqual([{ id: '1' }]);
  });

  it('getEntries includes ?date= when provided', async () => {
    mockFetchOnce([]);
    await getEntries('2026-07-27');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\?date=2026-07-27$/),
      expect.any(Object)
    );
  });

  it('getSummary calls GET /summary', async () => {
    mockFetchOnce([{ date: '2026-07-27' }]);
    const result = await getSummary();
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/summary$/), expect.any(Object));
    expect(result).toEqual([{ date: '2026-07-27' }]);
  });

  it('createEntry POSTs JSON to /entries/:stream', async () => {
    mockFetchOnce({ id: '1' }, { status: 201 });
    const result = await createEntry('food-prepared', { description: 'Pate', amountGrams: 50 });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\/food-prepared$/),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'Pate', amountGrams: 50 }),
      })
    );
    expect(result).toEqual({ id: '1' });
  });

  it('updateEntry PATCHes JSON to /entries/:stream/:id', async () => {
    mockFetchOnce({ id: '1', amountGrams: 45 });
    const result = await updateEntry('food-eaten', '1', { amountGrams: 45 });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\/food-eaten\/1$/),
      expect.objectContaining({ method: 'PATCH' })
    );
    expect(result).toEqual({ id: '1', amountGrams: 45 });
  });

  it('deleteEntry DELETEs /entries/:stream/:id', async () => {
    mockFetchOnce(null, { status: 204 });
    await deleteEntry('fluid-drunk', '1');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\/fluid-drunk\/1$/),
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('throws when the response is not ok', async () => {
    mockFetchOnce({ error: 'bad' }, { status: 400 });
    await expect(createEntry('food-eaten', { amountGrams: 1 })).rejects.toThrow();
  });
});

describe('localDateString', () => {
  it('formats a date as local YYYY-MM-DD', () => {
    expect(localDateString(new Date(2026, 6, 27, 1, 30))).toBe('2026-07-27');
  });

  it('pads single-digit months and days', () => {
    expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
