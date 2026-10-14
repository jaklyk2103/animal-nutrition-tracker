import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { signToken } from '../src/auth/tokens';
import { createMemoryRepository, createMemoryUserStore } from './helpers/memoryRepository';

const SECRET = 'test-secret';
const NOW = new Date('2026-03-10T12:00:00.000Z');

function setup() {
  const repo = createMemoryRepository();
  let counter = 0;
  const app = createApp({
    repo,
    users: createMemoryUserStore({ jakub: 'devpass' }),
    authSecret: SECRET,
    now: () => NOW,
    idGenerator: () => `id-${++counter}`,
  });
  const auth = { Authorization: `Bearer ${signToken({ sub: 'jakub', email: 'jakub' }, SECRET)}` };
  return { app, repo, auth };
}

describe('auth', () => {
  it('rejects requests without a token', async () => {
    const { app } = setup();
    await request(app).get('/api/entries').expect(401);
  });

  it('rejects a token signed with another secret', async () => {
    const { app } = setup();
    const bad = signToken({ sub: 'x', email: 'x' }, 'other');
    await request(app).get('/api/entries').set('Authorization', `Bearer ${bad}`).expect(401);
  });

  it('logs in and refreshes', async () => {
    const { app } = setup();
    const login = await request(app).post('/api/auth/login').send({ username: 'jakub', password: 'devpass' }).expect(200);
    await request(app).get('/api/entries').set('Authorization', `Bearer ${login.body.idToken}`).expect(200);
    const refreshed = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.refreshToken }).expect(200);
    expect(refreshed.body.idToken).toBeTruthy();
  });

  it('rejects wrong credentials and bad refresh tokens', async () => {
    const { app } = setup();
    await request(app).post('/api/auth/login').send({ username: 'jakub', password: 'nope' }).expect(401);
    await request(app).post('/api/auth/refresh').send({ refreshToken: 'garbage' }).expect(401);
  });

  it('exposes an unauthenticated health check', async () => {
    const { app } = setup();
    await request(app).get('/api/health').expect(200);
  });
});

describe('entries', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  const post = (role: string, body: object) => request(ctx.app).post(`/api/entries/${role}`).set(ctx.auth).send(body);

  it('creates and lists prepared entries for today', async () => {
    const created = await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    expect(created.body).toMatchObject({ id: 'id-1', type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 });
    const list = await request(ctx.app).get('/api/entries').set(ctx.auth).expect(200);
    expect(list.body).toEqual([expect.objectContaining({ id: 'id-1', role: 'prepared' })]);
  });

  it('requires consumed labels to match a recently prepared label', async () => {
    await post('consumed', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 10 }).expect(400);
    await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    await post('consumed', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 10 }).expect(201);
  });

  it('computes consumed netto from gross readings', async () => {
    await post('prepared', {
      type: 'FOOD',
      description: 'Wet',
      grossWeightGrams: 200,
      timestamp: '2026-03-10T08:00:00.000Z',
    }).expect(201);
    const res = await post('consumed', { type: 'FOOD', description: 'Wet', grossWeightGrams: 150 }).expect(201);
    expect(res.body).toMatchObject({ nettoWeightGrams: 50, grossWeightGrams: 150 });
    await post('consumed', { type: 'FOOD', description: 'Wet', grossWeightGrams: 500 }).expect(400);
  });

  it('rejects invalid payloads', async () => {
    await post('nope', {}).expect(400);
    await post('prepared', { type: 'FOOD', description: ' ', nettoWeightGrams: 1 }).expect(400);
    await post('prepared', { type: 'FOOD', description: 'x' }).expect(400);
    await post('prepared', { type: 'FOOD', description: 'x', nettoWeightGrams: -1 }).expect(400);
    await post('prepared', { type: 'SNACK', description: 'dentabite', pieceCount: 1 }).expect(400);
    await post('consumed', { type: 'SNACK', description: 'chips', pieceCount: 1 }).expect(400);
    await post('prepared', { type: 'FOOD', description: 'x', nettoWeightGrams: 1, timestamp: 'bad' }).expect(400);
    await post('prepared', { type: 'FOOD', description: 'x', nettoWeightGrams: 1, day: '10-03-2026' }).expect(400);
  });

  it('updates and deletes entries, returning 404 for unknown ids', async () => {
    await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    const patched = await request(ctx.app)
      .patch('/api/entries/prepared/id-1')
      .set(ctx.auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 90 })
      .expect(200);
    expect(patched.body.nettoWeightGrams).toBe(90);
    await request(ctx.app).patch('/api/entries/prepared/missing').set(ctx.auth).send({}).expect(404);
    await request(ctx.app).delete('/api/entries/prepared/id-1').set(ctx.auth).expect(204);
    await request(ctx.app).delete('/api/entries/prepared/id-1').set(ctx.auth).expect(404);
  });

  it('filters entries by date and timezone offset', async () => {
    await post('prepared', {
      type: 'FOOD',
      description: 'Wet',
      nettoWeightGrams: 80,
      timestamp: '2026-03-09T23:30:00.000Z',
    }).expect(201);
    const utc = await request(ctx.app).get('/api/entries?date=2026-03-09').set(ctx.auth);
    expect(utc.body).toHaveLength(1);
    const warsaw = await request(ctx.app).get('/api/entries?date=2026-03-10&tzOffsetMinutes=-60').set(ctx.auth);
    expect(warsaw.body).toHaveLength(1);
  });

  it('summarises consumption per day, including snacks', async () => {
    await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    await post('consumed', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 10 }).expect(201);
    await post('consumed', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 15 }).expect(201);
    await post('consumed', { type: 'SNACK', description: 'dentabite', pieceCount: 2 }).expect(201);
    const res = await request(ctx.app).get('/api/summary').set(ctx.auth).expect(200);
    expect(res.body).toEqual([
      {
        date: '2026-03-10',
        food: [{ description: 'Wet', grams: 25 }],
        drink: [],
        snacks: [{ description: 'dentabite', pieceCount: 2 }],
      },
    ]);
  });

  it('lists recent labels and validates the type', async () => {
    await post('prepared', { type: 'DRINK', description: 'Water', nettoWeightGrams: 100 }).expect(201);
    const res = await request(ctx.app).get('/api/labels?type=DRINK').set(ctx.auth).expect(200);
    expect(res.body).toEqual(['Water']);
    await request(ctx.app).get('/api/labels?type=X').set(ctx.auth).expect(400);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    await request(ctx.app).get('/api/unknown').set(ctx.auth).expect(404);
  });
});
