import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createAuthMiddleware } from '../../src/auth/middleware';
import { InvalidTokenError, type TokenVerifier } from '../../src/auth/tokenVerifier';

function buildApp(tokenVerifier: TokenVerifier) {
  const app = express();
  app.use(createAuthMiddleware(tokenVerifier));
  app.get('/whoami', (req, res) => res.json(req.user));
  return app;
}

describe('createAuthMiddleware', () => {
  it('returns 401 when no Authorization header is present', async () => {
    const app = buildApp({ verify: vi.fn() });
    const response = await request(app).get('/whoami');
    expect(response.status).toBe(401);
  });

  it('returns 401 when the token is invalid', async () => {
    const verify = vi.fn(async () => {
      throw new InvalidTokenError('bad token');
    });
    const app = buildApp({ verify });
    const response = await request(app).get('/whoami').set('Authorization', 'Bearer bad-token');
    expect(response.status).toBe(401);
  });

  it('attaches the verified user and calls next() for a valid token', async () => {
    const user = { sub: 'jakub', email: 'jakub@example.com' };
    const verify = vi.fn(async () => user);
    const app = buildApp({ verify });
    const response = await request(app).get('/whoami').set('Authorization', 'Bearer good-token');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(user);
    expect(verify).toHaveBeenCalledWith('good-token');
  });
});
