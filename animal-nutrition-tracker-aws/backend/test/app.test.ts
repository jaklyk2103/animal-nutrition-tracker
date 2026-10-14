import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { emptyData, addEntry, type Data } from '../src/entries';
import type { Store } from '../src/store';
import type { TokenVerifier } from '../src/auth/tokenVerifier';

function fakeTokenVerifier(): TokenVerifier {
  return { verify: vi.fn(async () => ({ sub: 'test-user', email: 'test@example.com' })) };
}

function api(app: Express) {
  const authed = (test: request.Test) => test.set('Authorization', 'Bearer test-token');
  return {
    get: (path: string) => authed(request(app).get(path)),
    post: (path: string) => authed(request(app).post(path)),
    patch: (path: string) => authed(request(app).patch(path)),
    delete: (path: string) => authed(request(app).delete(path)),
  };
}

function fakeStore(initialData: Data = emptyData()): Store & { _getData: () => Data } {
  let data = initialData;
  return {
    readData: vi.fn(async () => data),
    writeData: vi.fn(async (next: Data) => {
      data = next;
    }),
    _getData: () => data,
  };
}

describe('POST /entries/:role', () => {
  it('creates a prepared entry and persists it', async () => {
    const store = fakeStore();
    const app = createApp({
      store,
      tokenVerifier: fakeTokenVerifier(),
      now: () => new Date('2026-07-27T10:00:00.000Z'),
      idGenerator: () => 'fixed-id',
    });

    const response = await api(app)
      .post('/entries/prepared')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 'fixed-id',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 50,
    });
    expect(store._getData().prepared).toEqual([response.body]);
  });

  it('stores the provided day on the created entry', async () => {
    const store = fakeStore();
    const app = createApp({
      store,
      tokenVerifier: fakeTokenVerifier(),
      now: () => new Date('2026-08-17T20:13:00.000Z'),
      idGenerator: () => 'fixed-id',
    });

    const response = await api(app)
      .post('/entries/prepared')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50, day: '2026-08-18' });

    expect(response.status).toBe(201);
    expect(response.body.day).toBe('2026-08-18');
    expect(store._getData().prepared[0].day).toBe('2026-08-18');
  });

  it('returns 400 for a malformed day', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .post('/entries/prepared')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50, day: '18-08-2026' });

    expect(response.status).toBe(400);
  });

  it('creates an entry without a day when none is provided', async () => {
    const store = fakeStore();
    const app = createApp({
      store,
      tokenVerifier: fakeTokenVerifier(),
      now: () => new Date('2026-08-17T20:13:00.000Z'),
      idGenerator: () => 'fixed-id',
    });

    const response = await api(app)
      .post('/entries/prepared')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50 });

    expect(response.status).toBe(201);
    expect(response.body.day).toBeUndefined();
  });

  it('returns 400 for an invalid payload', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).post('/entries/prepared').send({});

    expect(response.status).toBe(400);
  });

  it('returns 400 for an unknown role', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .post('/entries/not-a-role')
      .send({ type: 'FOOD', description: 'x', nettoWeightGrams: 1 });

    expect(response.status).toBe(400);
  });

  it('returns 400 for a consumed entry whose label is not recent', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .post('/entries/consumed')
      .send({ type: 'FOOD', description: 'Unknown', nettoWeightGrams: 10 });

    expect(response.status).toBe(400);
  });

  it('chains a brutto consumed entry to its prepared checkpoint', async () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      { id: 'a', timestamp: '2026-07-27T20:00:00.000Z' }
    ));
    const store = fakeStore(data);
    const app = createApp({
      store,
      tokenVerifier: fakeTokenVerifier(),
      now: () => new Date('2026-07-28T07:00:00.000Z'),
      idGenerator: () => 'b',
    });

    const response = await api(app)
      .post('/entries/consumed')
      .send({ type: 'FOOD', description: 'Dry food', grossWeightGrams: 180 });

    expect(response.status).toBe(201);
    expect(response.body.nettoWeightGrams).toBe(70);
  });

  it('uses a client-supplied timestamp when provided', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier(), idGenerator: () => 'fixed-id' });

    const response = await api(app)
      .post('/entries/prepared')
      .send({
        type: 'FOOD',
        description: 'Dry food',
        nettoWeightGrams: 50,
        timestamp: '2026-07-29T08:15:00.000Z',
      });

    expect(response.status).toBe(201);
    expect(response.body.timestamp).toBe('2026-07-29T08:15:00.000Z');
  });

  it('chains a backdated brutto consumed entry to the correct earlier predecessor, not a later checkpoint', async () => {
    let data = emptyData();
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 },
      { id: 'a', timestamp: '2026-07-27T08:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'consumed',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 70, grossWeightGrams: 180 },
      { id: 'b', timestamp: '2026-07-27T10:00:00.000Z' }
    ));
    ({ data } = addEntry(
      data,
      'prepared',
      { type: 'FOOD', description: 'Dry food', grossWeightGrams: 400 },
      { id: 'c', timestamp: '2026-07-27T12:00:00.000Z' }
    ));
    const store = fakeStore(data);
    const app = createApp({
      store,
      tokenVerifier: fakeTokenVerifier(),
      now: () => new Date('2026-07-27T13:00:00.000Z'),
      idGenerator: () => 'd',
    });

    const response = await api(app)
      .post('/entries/consumed')
      .send({
        type: 'FOOD',
        description: 'Dry food',
        grossWeightGrams: 140,
        timestamp: '2026-07-27T11:00:00.000Z',
      });

    expect(response.status).toBe(201);
    // Must chain to the 10:00/180g reading (netto 40), not the 12:00/400g refill that
    // comes AFTER this backdated 11:00 entry.
    expect(response.body.nettoWeightGrams).toBe(40);
  });

  it('returns 400 for an invalid timestamp', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .post('/entries/prepared')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 50, timestamp: 'not-a-date' });

    expect(response.status).toBe(400);
  });

  it('creates a consumed snack entry with a fractional pieceCount', async () => {
    const store = fakeStore();
    const app = createApp({
      store,
      tokenVerifier: fakeTokenVerifier(),
      now: () => new Date('2026-07-27T10:00:00.000Z'),
      idGenerator: () => 'fixed-id',
    });

    const response = await api(app)
      .post('/entries/consumed')
      .send({ type: 'SNACK', description: 'wątrobka', pieceCount: 0.5 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 'fixed-id',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'SNACK',
      description: 'wątrobka',
      pieceCount: 0.5,
    });
  });

  it('returns 400 for a snack entry logged as prepared', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .post('/entries/prepared')
      .send({ type: 'SNACK', description: 'wątrobka', pieceCount: 1 });

    expect(response.status).toBe(400);
  });
});

describe('PATCH and DELETE /entries/:role/:id', () => {
  it('updates an existing entry', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'e1',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .patch('/entries/consumed/e1')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 45 });

    expect(response.status).toBe(200);
    expect(response.body.nettoWeightGrams).toBe(45);
    expect(response.body.timestamp).toBe('2026-07-27T10:00:00.000Z');
  });

  it('updates the timestamp when a client-supplied timestamp is provided', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'e1',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .patch('/entries/consumed/e1')
      .send({
        type: 'FOOD',
        description: 'Dry food',
        nettoWeightGrams: 30,
        timestamp: '2026-07-27T08:00:00.000Z',
      });

    expect(response.status).toBe(200);
    expect(response.body.timestamp).toBe('2026-07-27T08:00:00.000Z');
  });

  it('preserves the stored day when an entry is updated', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'e1',
      timestamp: '2026-08-17T20:13:00.000Z',
      day: '2026-08-18',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .patch('/entries/consumed/e1')
      .send({
        type: 'FOOD',
        description: 'Dry food',
        nettoWeightGrams: 45,
        timestamp: '2026-08-17T21:00:00.000Z',
      });

    expect(response.status).toBe(200);
    expect(response.body.day).toBe('2026-08-18');
    expect(store._getData().consumed[0].day).toBe('2026-08-18');
  });

  it('returns 400 for an invalid timestamp on PATCH', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'e1',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .patch('/entries/consumed/e1')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 30, timestamp: 'not-a-date' });

    expect(response.status).toBe(400);
  });

  it('returns 404 updating a missing entry', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app)
      .patch('/entries/consumed/missing')
      .send({ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 45 });

    expect(response.status).toBe(404);
  });

  it('deletes an existing entry', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'd1',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'DRINK',
      description: 'Water',
      nettoWeightGrams: 20,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).delete('/entries/consumed/d1');

    expect(response.status).toBe(204);
    expect(store._getData().consumed).toEqual([]);
  });

  it('returns 404 deleting a missing entry', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).delete('/entries/consumed/missing');

    expect(response.status).toBe(404);
  });
});

describe('GET /entries', () => {
  it('defaults to entries for today, tagged with role', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    data.consumed.push({
      id: 'b',
      timestamp: '2026-07-26T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 10,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier(), now: () => new Date('2026-07-27T12:00:00.000Z') });

    const response = await api(app).get('/entries');

    expect(response.status).toBe(200);
    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['a']);
    expect(response.body[0].role).toBe('consumed');
  });

  it('honors an explicit ?date= query param', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    data.consumed.push({
      id: 'b',
      timestamp: '2026-07-26T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 10,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).get('/entries?date=2026-07-26');

    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['b']);
  });

  it('honors tzOffsetMinutes when matching the date param', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-28T22:01:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).get('/entries?date=2026-07-29&tzOffsetMinutes=-120');

    expect(response.status).toBe(200);
    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['a']);
  });

  it('honors tzOffsetMinutes on the no-date fallback, matching entriesForDate bucketing', async () => {
    // `now` sits near a UTC day boundary so the old UTC-only fallback
    // ('2026-07-29') and the local-date fallback ('2026-07-30', given
    // tzOffsetMinutes=-120) genuinely disagree — this discriminates the
    // fix from the pre-fix behavior instead of coincidentally passing
    // under both.
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-29T23:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier(), now: () => new Date('2026-07-29T23:30:00.000Z') });

    const response = await api(app).get('/entries?tzOffsetMinutes=-120');

    expect(response.status).toBe(200);
    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['a']);
  });

  it('falls back to UTC bucketing when tzOffsetMinutes is out of range', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier(), now: () => new Date('2026-07-27T12:00:00.000Z') });

    const response = await api(app).get('/entries?tzOffsetMinutes=99999999');

    expect(response.status).toBe(200);
    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['a']);
  });
});

describe('GET /summary', () => {
  it('returns per-day, per-label totals', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).get('/summary');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { date: '2026-07-27', food: [{ description: 'Dry food', grams: 30 }], drink: [], snacks: [] },
    ]);
  });

  it('honors tzOffsetMinutes when grouping by date', async () => {
    const data = emptyData();
    data.consumed.push({
      id: 'a',
      timestamp: '2026-07-28T22:01:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 30,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).get('/summary?tzOffsetMinutes=-120');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { date: '2026-07-29', food: [{ description: 'Dry food', grams: 30 }], drink: [], snacks: [] },
    ]);
  });
});

describe('GET /labels', () => {
  it('returns recent labels for the given type', async () => {
    const data = emptyData();
    data.prepared.push({
      id: 'a',
      timestamp: '2026-07-27T10:00:00.000Z',
      type: 'FOOD',
      description: 'Dry food',
      nettoWeightGrams: 50,
    });
    const store = fakeStore(data);
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier(), now: () => new Date('2026-07-27T12:00:00.000Z') });

    const response = await api(app).get('/labels?type=FOOD');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(['Dry food']);
  });

  it('returns 400 for a missing or invalid type', async () => {
    const store = fakeStore();
    const app = createApp({ store, tokenVerifier: fakeTokenVerifier() });

    const response = await api(app).get('/labels');

    expect(response.status).toBe(400);
  });
});

describe('authentication', () => {
  it('rejects requests without a bearer token', async () => {
    const app = createApp({ store: fakeStore(), tokenVerifier: fakeTokenVerifier() });
    const response = await request(app).get('/summary');
    expect(response.status).toBe(401);
  });
});
