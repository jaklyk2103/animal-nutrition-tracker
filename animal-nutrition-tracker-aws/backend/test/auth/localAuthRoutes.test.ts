import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createLocalAuthRouter, parseLocalUsers } from '../../src/auth/localAuthRoutes';
import { verifyLocalToken, signLocalToken } from '../../src/auth/localTokenVerifier';

const SECRET = 'test-secret';
const USERS = parseLocalUsers('jakub:pass1,asia:pass2');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(createLocalAuthRouter({ users: USERS, secret: SECRET }));
  return app;
}

describe('parseLocalUsers', () => {
  it('parses a comma-separated user:pass list', () => {
    expect(USERS).toEqual([
      { sub: 'jakub', email: 'jakub', password: 'pass1' },
      { sub: 'asia', email: 'asia', password: 'pass2' },
    ]);
  });
});

describe('POST /auth/login', () => {
  it('returns tokens for valid credentials', async () => {
    const response = await request(buildApp()).post('/auth/login').send({ username: 'jakub', password: 'pass1' });
    expect(response.status).toBe(200);
    expect(verifyLocalToken(response.body.idToken, SECRET)).toEqual({ sub: 'jakub', email: 'jakub' });
  });

  it('returns 401 for an unknown user', async () => {
    const response = await request(buildApp()).post('/auth/login').send({ username: 'nobody', password: 'x' });
    expect(response.status).toBe(401);
  });

  it('returns 401 for the wrong password', async () => {
    const response = await request(buildApp()).post('/auth/login').send({ username: 'jakub', password: 'wrong' });
    expect(response.status).toBe(401);
  });
});

describe('POST /auth/refresh', () => {
  it('returns a new token pair for a valid refresh token', async () => {
    const refreshToken = signLocalToken({ sub: 'jakub', email: 'jakub' }, SECRET);
    const response = await request(buildApp()).post('/auth/refresh').send({ refreshToken });
    expect(response.status).toBe(200);
    expect(verifyLocalToken(response.body.idToken, SECRET)).toEqual({ sub: 'jakub', email: 'jakub' });
  });

  it('returns 401 for an invalid refresh token', async () => {
    const response = await request(buildApp()).post('/auth/refresh').send({ refreshToken: 'garbage' });
    expect(response.status).toBe(401);
  });
});
