import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { createMemoryRepository } from './helpers/memoryRepository';
import { createMemoryAnimalRepository } from './helpers/memoryAnimalRepository';

describe('static frontend serving', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-'));
  const app = createApp({
    repo: createMemoryRepository(),
    animals: createMemoryAnimalRepository(),
    verifyToken: async () => {
      throw new Error('invalid token');
    },
    staticDir: dir,
  });

  beforeAll(() => {
    fs.writeFileSync(path.join(dir, 'index.html'), '<div id="app"></div>');
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'assets', 'app-abc.js'), 'console.log(1)');
  });
  afterAll(() => fs.rmSync(dir, { recursive: true }));

  it('serves index.html at the root without caching', async () => {
    const res = await request(app).get('/').expect(200);
    expect(res.text).toContain('id="app"');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('falls back to index.html for client-side routes', async () => {
    const res = await request(app).get('/history/2026-03-10').expect(200);
    expect(res.text).toContain('id="app"');
  });

  it('caches hashed assets immutably', async () => {
    const res = await request(app).get('/assets/app-abc.js').expect(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('keeps the API behind auth rather than falling back to the SPA', async () => {
    await request(app).get('/api/entries').expect(401);
  });
});
