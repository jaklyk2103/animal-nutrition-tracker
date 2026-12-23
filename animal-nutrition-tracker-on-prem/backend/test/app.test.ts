import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { createMemoryRepository } from './helpers/memoryRepository';
import { DEFAULT_FACTORS } from '../src/animals';
import { createMemoryAnimalRepository } from './helpers/memoryAnimalRepository';

const NOW = new Date('2026-03-10T12:00:00.000Z');
const USERS: Record<string, { sub: string; preferred_username: string; email: string }> = {
  'token-owner': { sub: 'user-1', preferred_username: 'owner', email: 'Owner@Example.com' },
  'token-guest': { sub: 'user-2', preferred_username: 'guest', email: 'guest@example.com' },
  'token-stranger': { sub: 'user-3', preferred_username: 'stranger', email: 'stranger@example.com' },
};
const TOKEN = 'token-owner';
const ANIMAL = 'animal-1';
const base = `/api/animals/${ANIMAL}`;

function setup() {
  const repo = createMemoryRepository();
  const animals = createMemoryAnimalRepository();
  animals.animals.push({ id: ANIMAL, name: 'Daisy', species: 'cat', factors: DEFAULT_FACTORS });
  animals.members.push({ animalId: ANIMAL, email: 'owner@example.com', sub: 'user-1', role: 'owner', status: 'active' });
  let counter = 0;
  const app = createApp({
    repo,
    animals,
    verifyToken: async (token) => {
      const user = USERS[token];
      if (!user) throw new Error('invalid token');
      return user;
    },
    now: () => NOW,
    idGenerator: () => `id-${++counter}`,
  });
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  return { app, repo, animals, auth: as(TOKEN), as };
}

describe('auth', () => {
  it('rejects requests without a token', async () => {
    const { app } = setup();
    await request(app).get(`${base}/entries`).expect(401);
  });

  it('rejects a token the verifier does not accept', async () => {
    const { app } = setup();
    await request(app).get(`${base}/entries`).set('Authorization', 'Bearer forged').expect(401);
  });

  it('rejects a malformed authorization header', async () => {
    const { app } = setup();
    await request(app).get(`${base}/entries`).set('Authorization', `Token ${TOKEN}`).expect(401);
  });

  it('accepts a token the verifier accepts', async () => {
    const { app, auth } = setup();
    await request(app).get(`${base}/entries`).set(auth).expect(200);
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

  const post = (role: string, body: object) => request(ctx.app).post(`${base}/entries/${role}`).set(ctx.auth).send(body);

  it('creates and lists prepared entries for today', async () => {
    const created = await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    expect(created.body).toMatchObject({ id: 'id-1', type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 });
    const list = await request(ctx.app).get(`${base}/entries`).set(ctx.auth).expect(200);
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

  it('accepts a fractional pieceCount when editing a snack entry', async () => {
    await post('consumed', { type: 'SNACK', description: 'dentabite', pieceCount: 1 }).expect(201);
    const patched = await request(ctx.app)
      .patch(`${base}/entries/consumed/id-1`)
      .set(ctx.auth)
      .send({ type: 'SNACK', description: 'dentabite', pieceCount: 0.75 })
      .expect(200);
    expect(patched.body.pieceCount).toBe(0.75);
  });

  describe('excretion entries', () => {
    it('logs pee and poop as a bare event at the given time', async () => {
      const created = await post('excreted', { type: 'PEE', timestamp: '2026-03-10T08:15:00.000Z' }).expect(201);
      expect(created.body).toMatchObject({ id: 'id-1', type: 'PEE', description: '', timestamp: '2026-03-10T08:15:00.000Z' });
      await post('excreted', { type: 'POOP' }).expect(201);
      await post('excreted', { type: 'VOMIT' }).expect(201);
      const list = await request(ctx.app).get(`${base}/entries?date=2026-03-10`).set(ctx.auth);
      expect(list.body.map((e: { role: string; type: string }) => [e.role, e.type]).sort()).toEqual([
        ['excreted', 'PEE'],
        ['excreted', 'POOP'],
        ['excreted', 'VOMIT'],
      ]);
    });

    it('rejects nutrition types, amounts and descriptions mix-ups', async () => {
      await post('excreted', { type: 'FOOD' }).expect(400);
      await post('excreted', { type: 'PEE', nettoWeightGrams: 5 }).expect(400);
      await post('excreted', { type: 'PEE', pieceCount: 1 }).expect(400);
      await post('prepared', { type: 'PEE', description: 'x', nettoWeightGrams: 5 }).expect(400);
      await post('consumed', { type: 'POOP', description: 'x', nettoWeightGrams: 5 }).expect(400);
    });

    it('can change the time and delete, and is left out of the consumption summary', async () => {
      await post('excreted', { type: 'POOP', timestamp: '2026-03-10T08:15:00.000Z' }).expect(201);
      const patched = await request(ctx.app)
        .patch(`${base}/entries/excreted/id-1`)
        .set(ctx.auth)
        .send({ type: 'POOP', timestamp: '2026-03-10T09:00:00.000Z' })
        .expect(200);
      expect(patched.body.timestamp).toBe('2026-03-10T09:00:00.000Z');
      expect((await request(ctx.app).get(`${base}/summary`).set(ctx.auth)).body).toEqual([]);
      await request(ctx.app).delete(`${base}/entries/excreted/id-1`).set(ctx.auth).expect(204);
    });
  });

  it('updates and deletes entries, returning 404 for unknown ids', async () => {
    await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    const patched = await request(ctx.app)
      .patch(`${base}/entries/prepared/id-1`)
      .set(ctx.auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 90 })
      .expect(200);
    expect(patched.body.nettoWeightGrams).toBe(90);
    await request(ctx.app).patch(`${base}/entries/prepared/missing`).set(ctx.auth).send({}).expect(404);
    await request(ctx.app).delete(`${base}/entries/prepared/id-1`).set(ctx.auth).expect(204);
    await request(ctx.app).delete(`${base}/entries/prepared/id-1`).set(ctx.auth).expect(404);
  });

  it('filters entries by date and timezone offset', async () => {
    await post('prepared', {
      type: 'FOOD',
      description: 'Wet',
      nettoWeightGrams: 80,
      timestamp: '2026-03-09T23:30:00.000Z',
    }).expect(201);
    const utc = await request(ctx.app).get(`${base}/entries?date=2026-03-09`).set(ctx.auth);
    expect(utc.body).toHaveLength(1);
    const warsaw = await request(ctx.app).get(`${base}/entries?date=2026-03-10&tzOffsetMinutes=-60`).set(ctx.auth);
    expect(warsaw.body).toHaveLength(1);
  });

  it('summarises consumption per day, including snacks', async () => {
    await post('prepared', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    await post('consumed', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 10 }).expect(201);
    await post('consumed', { type: 'FOOD', description: 'Wet', nettoWeightGrams: 15 }).expect(201);
    await post('consumed', { type: 'SNACK', description: 'dentabite', pieceCount: 2 }).expect(201);
    const res = await request(ctx.app).get(`${base}/summary`).set(ctx.auth).expect(200);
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
    const res = await request(ctx.app).get(`${base}/labels?type=DRINK`).set(ctx.auth).expect(200);
    expect(res.body).toEqual(['Water']);
    await request(ctx.app).get(`${base}/labels?type=X`).set(ctx.auth).expect(400);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    await request(ctx.app).get('/api/unknown').set(ctx.auth).expect(404);
  });
});

describe('animals', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  const guest = () => ctx.as('token-guest');

  it('lists only the animals the user belongs to', async () => {
    const mine = await request(ctx.app).get('/api/animals').set(ctx.auth).expect(200);
    expect(mine.body).toEqual([
      {
        id: ANIMAL,
        name: 'Daisy',
        species: 'cat',
        factors: DEFAULT_FACTORS,
        role: 'owner',
        status: 'active',
        members: [{ email: 'owner@example.com', role: 'owner', status: 'active' }],
      },
    ]);
    const theirs = await request(ctx.app).get('/api/animals').set(ctx.as('token-stranger')).expect(200);
    expect(theirs.body).toEqual([]);
  });

  it('creates an animal owned by the caller', async () => {
    const res = await request(ctx.app)
      .post('/api/animals')
      .set(ctx.auth)
      .send({ name: ' Pepper ', species: 'dog' })
      .expect(201);
    expect(res.body).toMatchObject({ id: 'id-1', name: 'Pepper', species: 'dog', role: 'owner', status: 'active' });
    await request(ctx.app).post('/api/animals').set(ctx.auth).send({ name: '' }).expect(400);
    await request(ctx.app).post('/api/animals').set(ctx.auth).send({ name: 'X', species: 'dragon' }).expect(400);
  });

  describe('calorie factors', () => {
    it('gives a new animal the default factors unless others are sent', async () => {
      const plain = await request(ctx.app).post('/api/animals').set(ctx.auth).send({ name: 'A' }).expect(201);
      expect(plain.body.factors).toEqual(DEFAULT_FACTORS);
      const custom = await request(ctx.app)
        .post('/api/animals')
        .set(ctx.auth)
        .send({ name: 'B', species: 'dog', factors: { kcalPer100gDry: 380 } })
        .expect(201);
      expect(custom.body.factors).toEqual({ ...DEFAULT_FACTORS, kcalPer100gDry: 380 });
    });

    it('lets members change the factors but not the name', async () => {
      await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: 'guest@example.com' }).expect(201);
      await request(ctx.app).post(`${base}/accept`).set(ctx.as('token-guest')).expect(200);
      const res = await request(ctx.app)
        .patch(base)
        .set(ctx.as('token-guest'))
        .send({ name: 'Daisy', species: 'cat', factors: { kcalPer100gDry: 360 } })
        .expect(200);
      expect(res.body.factors.kcalPer100gDry).toBe(360);
      await request(ctx.app).patch(base).set(ctx.as('token-guest')).send({ name: 'Mine' }).expect(403);
    });

    it('lets the owner change them and keeps the rest', async () => {
      const res = await request(ctx.app)
        .patch(base)
        .set(ctx.auth)
        .send({ factors: { waterPercentWet: 80 } })
        .expect(200);
      expect(res.body.factors).toEqual({ ...DEFAULT_FACTORS, waterPercentWet: 80 });
    });

    it('rejects values that are not sensible', async () => {
      for (const factors of [{ kcalPer100gDry: -1 }, { waterPercentDry: 101 }, { kcalPer100gWet: '100' }, { kcalPer100gWet: null }]) {
        await request(ctx.app).patch(base).set(ctx.auth).send({ factors }).expect(400);
      }
    });
  });

  it('hides animals and their entries from people without access', async () => {
    await request(ctx.app).post(`${base}/entries/prepared`).set(ctx.auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    await request(ctx.app).get(`${base}/entries`).set(ctx.as('token-stranger')).expect(404);
    await request(ctx.app).get(`${base}/summary`).set(ctx.as('token-stranger')).expect(404);
    await request(ctx.app).post(`${base}/entries/prepared`).set(ctx.as('token-stranger'))
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(404);
    await request(ctx.app).delete(base).set(ctx.as('token-stranger')).expect(404);
  });

  it('keeps entries and labels separate per animal', async () => {
    const other = await request(ctx.app).post('/api/animals').set(ctx.auth).send({ name: 'Pepper' }).expect(201);
    await request(ctx.app).post(`${base}/entries/prepared`).set(ctx.auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    const otherBase = `/api/animals/${other.body.id}`;
    expect((await request(ctx.app).get(`${otherBase}/entries`).set(ctx.auth)).body).toEqual([]);
    expect((await request(ctx.app).get(`${otherBase}/labels?type=FOOD`).set(ctx.auth)).body).toEqual([]);
    await request(ctx.app).post(`${otherBase}/entries/consumed`).set(ctx.auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 10 }).expect(400);
    await request(ctx.app).patch(`${otherBase}/entries/prepared/id-2`).set(ctx.auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 1 }).expect(404);
  });

  it('shares an animal through an invitation the guest has to accept', async () => {
    await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: ' Guest@Example.com ' }).expect(201);
    await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: 'guest@example.com' }).expect(409);
    await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: 'nope' }).expect(400);

    // Pending: the guest sees the invitation, but neither the entries nor the other people.
    const pending = await request(ctx.app).get('/api/animals').set(guest()).expect(200);
    expect(pending.body).toEqual([
      { id: ANIMAL, name: 'Daisy', species: 'cat', factors: DEFAULT_FACTORS, role: 'member', status: 'pending', members: [] },
    ]);
    await request(ctx.app).get(`${base}/entries`).set(guest()).expect(404);

    const accepted = await request(ctx.app).post(`${base}/accept`).set(guest()).expect(200);
    expect(accepted.body.status).toBe('active');
    expect(accepted.body.members).toHaveLength(2);
    await request(ctx.app).get(`${base}/entries`).set(guest()).expect(200);
    await request(ctx.app).post(`${base}/entries/prepared`).set(guest())
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    await request(ctx.app).post(`${base}/accept`).set(guest()).expect(404);
  });

  it('does not hand an existing membership to another account with the same email', async () => {
    USERS['token-impostor'] = { sub: 'user-4', preferred_username: 'impostor', email: 'owner@example.com' };
    expect((await request(ctx.app).get('/api/animals').set(ctx.as('token-impostor')).expect(200)).body).toEqual([]);
    await request(ctx.app).get(`${base}/entries`).set(ctx.as('token-impostor')).expect(404);
    await request(ctx.app).get(`${base}/entries`).set(ctx.auth).expect(200);
  });

  it('lets an invitation be declined or cancelled', async () => {
    await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: 'guest@example.com' }).expect(201);
    await request(ctx.app).post(`${base}/decline`).set(guest()).expect(204);
    expect((await request(ctx.app).get('/api/animals').set(guest())).body).toEqual([]);

    await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: 'guest@example.com' }).expect(201);
    await request(ctx.app).delete(`${base}/members/guest%40example.com`).set(ctx.auth).expect(204);
    await request(ctx.app).post(`${base}/accept`).set(guest()).expect(404);
  });

  describe('with an active guest', () => {
    beforeEach(async () => {
      await request(ctx.app).post(`${base}/members`).set(ctx.auth).send({ email: 'guest@example.com' }).expect(201);
      await request(ctx.app).post(`${base}/accept`).set(guest()).expect(200);
    });

    it('only lets the owner rename, delete and invite', async () => {
      await request(ctx.app).patch(base).set(guest()).send({ name: 'Mine' }).expect(403);
      await request(ctx.app).delete(base).set(guest()).expect(403);
      await request(ctx.app).post(`${base}/members`).set(guest()).send({ email: 'x@example.com' }).expect(403);
      const renamed = await request(ctx.app).patch(base).set(ctx.auth).send({ name: 'Daisy II' }).expect(200);
      expect(renamed.body).toMatchObject({ name: 'Daisy II', species: 'cat' });
    });

    it('lets the guest leave but not remove others, and never removes the owner', async () => {
      await request(ctx.app).delete(`${base}/members/owner%40example.com`).set(guest()).expect(403);
      await request(ctx.app).delete(`${base}/members/owner%40example.com`).set(ctx.auth).expect(403);
      await request(ctx.app).delete(`${base}/members/guest%40example.com`).set(guest()).expect(204);
      await request(ctx.app).get(`${base}/entries`).set(guest()).expect(404);
    });

    it('lets the owner remove the guest and delete the animal with its entries', async () => {
      await request(ctx.app).delete(`${base}/members/guest%40example.com`).set(ctx.auth).expect(204);
      await request(ctx.app).get(`${base}/entries`).set(guest()).expect(404);
      await request(ctx.app).delete(base).set(ctx.auth).expect(204);
      await request(ctx.app).get(`${base}/entries`).set(ctx.auth).expect(404);
    });
  });
});

describe('legacy routes of frontends from before animals', () => {
  it('serve the first animal of the caller', async () => {
    const { app, auth, as } = setup();
    await request(app).post('/api/entries/prepared').set(auth)
      .send({ type: 'FOOD', description: 'Wet', nettoWeightGrams: 80 }).expect(201);
    const list = await request(app).get('/api/entries?tzOffsetMinutes=0').set(auth).expect(200);
    expect(list.body).toEqual([expect.objectContaining({ description: 'Wet', role: 'prepared' })]);
    await request(app).get('/api/summary?tzOffsetMinutes=0').set(auth).expect(200);
    await request(app).get('/api/labels?type=FOOD').set(auth).expect(200);
    await request(app).delete('/api/entries/prepared/id-1').set(auth).expect(204);
    // The same entries are visible through the animal-scoped route.
    expect((await request(app).get(`${base}/entries`).set(auth)).body).toEqual([]);
    // Somebody without an animal gets a 404 rather than anybody else's data.
    await request(app).get('/api/entries').set(as('token-stranger')).expect(404);
  });
});
