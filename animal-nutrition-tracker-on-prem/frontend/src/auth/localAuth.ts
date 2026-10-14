import { AuthRejectedError, type AuthBackend, type AuthTokens } from './types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';
const ID_TOKEN_TTL_MS = 60 * 60 * 1000;

async function post(path: string, body: unknown): Promise<{ idToken: string; refreshToken: string }> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const message = `Request to ${path} failed with status ${response.status}`;
    if (response.status === 401) {
      throw new AuthRejectedError(message);
    }
    throw new Error(message);
  }
  return response.json();
}

function toTokens(raw: { idToken: string; refreshToken: string }): AuthTokens {
  return { ...raw, expiresAt: Date.now() + ID_TOKEN_TTL_MS };
}

export const localAuth: AuthBackend = {
  async login(username: string, password: string): Promise<AuthTokens> {
    return toTokens(await post('/auth/login', { username, password }));
  },
  async refresh(refreshToken: string): Promise<AuthTokens> {
    return toTokens(await post('/auth/refresh', { refreshToken }));
  },
};
