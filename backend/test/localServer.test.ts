import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createLocalApp } from '../src/localServer';
import { emptyData, type Data } from '../src/entries';
import type { Store } from '../src/store';
import type { TokenVerifier } from '../src/auth/tokenVerifier';

function fakeStore(): Store {
  let data = emptyData();
  return {
    readData: vi.fn(async () => data),
    writeData: vi.fn(async (next: Data) => {
      data = next;
    }),
  };
}

function fakeTokenVerifier(): TokenVerifier {
  return { verify: vi.fn(async () => ({ sub: 'test-user', email: 'test@example.com' })) };
}

describe('createLocalApp', () => {
  it('serves the API with CORS headers so the Vite dev server origin can call it', async () => {
    const app = createLocalApp(fakeStore(), fakeTokenVerifier());

    const response = await request(app).get('/summary').set('Authorization', 'Bearer test-token');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('*');
  });

  it('answers preflight requests without touching the store', async () => {
    const store = fakeStore();
    const app = createLocalApp(store, fakeTokenVerifier());

    const response = await request(app)
      .options('/entries/prepared')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-methods']).toContain('POST');
    expect(response.headers['access-control-allow-headers']).toContain('Authorization');
    expect(store.readData).not.toHaveBeenCalled();
  });

  it('rejects requests without a bearer token', async () => {
    const app = createLocalApp(fakeStore(), fakeTokenVerifier());
    const response = await request(app).get('/summary');
    expect(response.status).toBe(401);
  });
});
