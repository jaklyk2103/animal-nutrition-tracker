import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { emptyData, type Data } from '../src/entries';
import type { Store } from '../src/store';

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

describe('POST /entries/:stream', () => {
  it('creates a food-prepared entry and persists it', async () => {
    const store = fakeStore();
    const app = createApp({
      store,
      now: () => new Date('2026-07-27T10:00:00.000Z'),
      idGenerator: () => 'fixed-id',
    });

    const response = await request(app)
      .post('/entries/food-prepared')
      .send({ description: 'Chicken pate', amountGrams: 50 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 'fixed-id',
      timestamp: '2026-07-27T10:00:00.000Z',
      description: 'Chicken pate',
      amountGrams: 50,
    });
    expect(store._getData().foodPrepared).toEqual([response.body]);
  });

  it('returns 400 for an invalid payload', async () => {
    const store = fakeStore();
    const app = createApp({ store });

    const response = await request(app).post('/entries/food-eaten').send({});

    expect(response.status).toBe(400);
  });

  it('returns 400 for an unknown stream', async () => {
    const store = fakeStore();
    const app = createApp({ store });

    const response = await request(app)
      .post('/entries/not-a-stream')
      .send({ amountGrams: 1 });

    expect(response.status).toBe(400);
  });
});

describe('PATCH and DELETE /entries/:stream/:id', () => {
  it('updates an existing entry', async () => {
    const data = emptyData();
    data.foodEaten.push({ id: 'e1', timestamp: '2026-07-27T10:00:00.000Z', amountGrams: 30 });
    const store = fakeStore(data);
    const app = createApp({ store });

    const response = await request(app).patch('/entries/food-eaten/e1').send({ amountGrams: 45 });

    expect(response.status).toBe(200);
    expect(response.body.amountGrams).toBe(45);
  });

  it('returns 404 updating a missing entry', async () => {
    const store = fakeStore();
    const app = createApp({ store });

    const response = await request(app)
      .patch('/entries/food-eaten/missing')
      .send({ amountGrams: 45 });

    expect(response.status).toBe(404);
  });

  it('deletes an existing entry', async () => {
    const data = emptyData();
    data.fluidDrunk.push({ id: 'd1', timestamp: '2026-07-27T10:00:00.000Z', amountGrams: 20 });
    const store = fakeStore(data);
    const app = createApp({ store });

    const response = await request(app).delete('/entries/fluid-drunk/d1');

    expect(response.status).toBe(204);
    expect(store._getData().fluidDrunk).toEqual([]);
  });

  it('returns 404 deleting a missing entry', async () => {
    const store = fakeStore();
    const app = createApp({ store });

    const response = await request(app).delete('/entries/fluid-drunk/missing');

    expect(response.status).toBe(404);
  });
});

describe('GET /entries', () => {
  it('defaults to entries for today', async () => {
    const data = emptyData();
    data.foodEaten.push({ id: 'a', timestamp: '2026-07-27T10:00:00.000Z', amountGrams: 30 });
    data.foodEaten.push({ id: 'b', timestamp: '2026-07-26T10:00:00.000Z', amountGrams: 10 });
    const store = fakeStore(data);
    const app = createApp({ store, now: () => new Date('2026-07-27T12:00:00.000Z') });

    const response = await request(app).get('/entries');

    expect(response.status).toBe(200);
    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['a']);
  });

  it('honors an explicit ?date= query param', async () => {
    const data = emptyData();
    data.foodEaten.push({ id: 'a', timestamp: '2026-07-27T10:00:00.000Z', amountGrams: 30 });
    data.foodEaten.push({ id: 'b', timestamp: '2026-07-26T10:00:00.000Z', amountGrams: 10 });
    const store = fakeStore(data);
    const app = createApp({ store });

    const response = await request(app).get('/entries?date=2026-07-26');

    expect(response.body.map((e: { id: string }) => e.id)).toEqual(['b']);
  });
});

describe('GET /summary', () => {
  it('returns per-day totals', async () => {
    const data = emptyData();
    data.foodEaten.push({ id: 'a', timestamp: '2026-07-27T10:00:00.000Z', amountGrams: 30 });
    const store = fakeStore(data);
    const app = createApp({ store });

    const response = await request(app).get('/summary');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ date: '2026-07-27', foodEatenGrams: 30, fluidDrunkGrams: 0 }]);
  });
});
