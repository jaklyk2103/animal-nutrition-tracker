import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import {
  getEntries,
  getSummary,
  getLabels,
  createAnimal,
  updateAnimal,
  deleteAnimal,
  inviteMember,
  removeMember,
  acceptInvitation,
  declineInvitation,
  createEntry,
  updateEntry,
  deleteEntry,
  localDateString,
  localTimeString,
  combineLocalDateAndTime,
  setSelectedAnimalId,
} from '../src/api/client';
import { getAccessToken, logout } from '../src/auth/keycloak';

vi.mock('../src/auth/keycloak', () => ({
  getAccessToken: vi.fn(async (forceRefresh?: boolean) => (forceRefresh ? 'refreshed-token' : 'initial-token')),
  logout: vi.fn(),
}));

function mockFetchOnce(body: unknown, { status = 200 }: { status?: number } = {}) {
  global.fetch = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('localDateString', () => {
  it('formats a date as local YYYY-MM-DD', () => {
    expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('pads single-digit month and day', () => {
    expect(localDateString(new Date(2026, 8, 9))).toBe('2026-09-09');
  });
});

describe('localTimeString', () => {
  it('formats a time as local HH:MM', () => {
    expect(localTimeString(new Date(2026, 6, 29, 14, 32))).toBe('14:32');
  });

  it('pads single-digit hours and minutes', () => {
    expect(localTimeString(new Date(2026, 6, 29, 9, 5))).toBe('09:05');
  });
});

describe('combineLocalDateAndTime', () => {
  it('combines a local date and time into a full ISO timestamp', () => {
    const expected = new Date(2026, 6, 29, 14, 32, 0, 0).toISOString();
    expect(combineLocalDateAndTime('2026-07-29', '14:32')).toBe(expected);
  });

  it('handles midnight correctly', () => {
    const expected = new Date(2026, 0, 1, 0, 0, 0, 0).toISOString();
    expect(combineLocalDateAndTime('2026-01-01', '00:00')).toBe(expected);
  });
});

describe('api client', () => {
  beforeEach(() => {
    setSelectedAnimalId('animal-1');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('getEntries calls GET /entries with tzOffsetMinutes and no date by default', async () => {
    mockFetchOnce([{ id: '1' }]);
    const result = await getEntries();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\?tzOffsetMinutes=-?\d+$/),
      expect.any(Object)
    );
    expect(result).toEqual([{ id: '1' }]);
  });

  it('getEntries includes ?date= before tzOffsetMinutes when a date is provided', async () => {
    mockFetchOnce([]);
    await getEntries('2026-07-27');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\?date=2026-07-27&tzOffsetMinutes=-?\d+$/),
      expect.any(Object)
    );
  });

  it('getSummary calls GET /summary with tzOffsetMinutes', async () => {
    mockFetchOnce([
      { date: '2026-07-27', food: [{ description: 'Dry food', grams: 30 }], drink: [] },
    ]);
    const result = await getSummary();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/summary\?tzOffsetMinutes=-?\d+$/),
      expect.any(Object)
    );
    expect(result).toEqual([
      { date: '2026-07-27', food: [{ description: 'Dry food', grams: 30 }], drink: [] },
    ]);
  });

  it('getLabels calls GET /labels?type=', async () => {
    mockFetchOnce(['Dry food']);
    const result = await getLabels('FOOD');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/labels\?type=FOOD$/), expect.any(Object));
    expect(result).toEqual(['Dry food']);
  });

  it('createEntry POSTs JSON to /entries/:role', async () => {
    mockFetchOnce({ id: '1' }, { status: 201 });
    const result = await createEntry('prepared', { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\/prepared$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 }),
      })
    );
    expect(result).toEqual({ id: '1' });
  });

  it('updateEntry PATCHes JSON to /entries/:role/:id', async () => {
    mockFetchOnce({ id: '1', nettoWeightGrams: 45 });
    const result = await updateEntry('consumed', '1', {
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 45,
    });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\/consumed\/1$/),
      expect.objectContaining({ method: 'PATCH' })
    );
    expect(result).toEqual({ id: '1', nettoWeightGrams: 45 });
  });

  it('deleteEntry DELETEs /entries/:role/:id', async () => {
    mockFetchOnce(null, { status: 204 });
    await deleteEntry('consumed', '1');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/entries\/consumed\/1$/),
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('throws with the server error message when the response includes one', async () => {
    mockFetchOnce({ error: 'no previous gross-weight reading found for this label' }, { status: 400 });
    await expect(
      createEntry('consumed', { type: 'FOOD', description: 'x', grossWeightGrams: 1 })
    ).rejects.toThrow('no previous gross-weight reading found for this label');
  });

  it('throws a generic message when the response body has no parseable error field', async () => {
    global.fetch = vi.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('not json');
      },
    })) as unknown as typeof fetch;
    await expect(
      createEntry('consumed', { type: 'FOOD', description: 'x', nettoWeightGrams: 1 })
    ).rejects.toThrow('Request to /animals/animal-1/entries/consumed failed with status 500');
  });
});

describe('api client authentication', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(getAccessToken).mockClear();
    vi.mocked(logout).mockClear();
  });

  it('attaches the Authorization header from getAccessToken', async () => {
    mockFetchOnce([]);
    await getEntries();
    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer initial-token' }) })
    );
  });

  it('retries once with a forced refresh on a 401, then succeeds', async () => {
    let call = 0;
    global.fetch = vi.fn(async () => {
      call += 1;
      if (call === 1) return { ok: false, status: 401, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => [] };
    }) as unknown as typeof fetch;

    const result = await getEntries();
    expect(result).toEqual([]);
    expect(getAccessToken).toHaveBeenCalledWith(true);
  });

  it('logs out when the retried request also gets a 401', async () => {
    global.fetch = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })) as unknown as typeof fetch;
    await expect(getEntries()).rejects.toThrow();
    expect(logout).toHaveBeenCalled();
  });
});

describe('animal management calls', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('createAnimal POSTs the payload to /animals', async () => {
    mockFetchOnce({ id: 'a1' }, { status: 201 });
    await createAnimal({ name: 'Daisy', species: 'cat' });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/animals$/),
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ name: 'Daisy', species: 'cat' }) })
    );
  });

  it('inviteMember POSTs the email to the animal members', async () => {
    mockFetchOnce({ id: 'a1' }, { status: 201 });
    await inviteMember('a1', 'x@y.z');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/animals\/a1\/members$/),
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ email: 'x@y.z' }) })
    );
  });

  it('removeMember DELETEs the url-encoded email', async () => {
    mockFetchOnce(null, { status: 204 });
    await removeMember('a1', 'a+b@y.z');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/animals\/a1\/members\/a%2Bb%40y\.z$/),
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('accepts and declines invitations', async () => {
    mockFetchOnce({ id: 'a1' });
    await acceptInvitation('a1');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/animals\/a1\/accept$/), expect.objectContaining({ method: 'POST' }));
    mockFetchOnce(null, { status: 204 });
    await declineInvitation('a1');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/animals\/a1\/decline$/), expect.objectContaining({ method: 'POST' }));
  });

  it('updateAnimal PATCHes and deleteAnimal DELETEs the animal', async () => {
    mockFetchOnce({ id: 'a1' });
    await updateAnimal('a1', { name: 'Dee' });
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/animals\/a1$/), expect.objectContaining({ method: 'PATCH' }));
    mockFetchOnce(null, { status: 204 });
    await deleteAnimal('a1');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/animals\/a1$/), expect.objectContaining({ method: 'DELETE' }));
  });
});
