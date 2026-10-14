import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const backend = {
  login: vi.fn(),
  refresh: vi.fn(),
};

vi.mock('../src/auth/localAuth', () => ({ localAuth: backend }));
vi.mock('../src/auth/cognitoAuth', () => ({ cognitoAuth: backend }));

async function freshSession() {
  vi.resetModules();
  const [session, types] = await Promise.all([import('../src/auth/session'), import('../src/auth/types')]);
  return { ...session, AuthRejectedError: types.AuthRejectedError };
}

describe('session', () => {
  beforeEach(() => {
    localStorage.clear();
    backend.login.mockReset();
    backend.refresh.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts unauthenticated with nothing in storage', async () => {
    const { isAuthenticated } = await freshSession();
    expect(isAuthenticated.value).toBe(false);
  });

  it('becomes authenticated after a successful login and persists tokens', async () => {
    backend.login.mockResolvedValue({ idToken: 'id-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 3600_000 });
    const { login, isAuthenticated } = await freshSession();
    await login('jakub', 'devpass');
    expect(isAuthenticated.value).toBe(true);
    expect(localStorage.getItem('animal-nutrition-tracker:auth')).toContain('id-1');
  });

  it('logout clears authentication and storage', async () => {
    backend.login.mockResolvedValue({ idToken: 'id-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 3600_000 });
    const { login, logout, isAuthenticated } = await freshSession();
    await login('jakub', 'devpass');
    logout();
    expect(isAuthenticated.value).toBe(false);
    expect(localStorage.getItem('animal-nutrition-tracker:auth')).toBeNull();
  });

  it('getIdToken returns the cached token when it is not near expiry', async () => {
    backend.login.mockResolvedValue({ idToken: 'id-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 3600_000 });
    const { login, getIdToken } = await freshSession();
    await login('jakub', 'devpass');
    expect(await getIdToken()).toBe('id-1');
    expect(backend.refresh).not.toHaveBeenCalled();
  });

  it('getIdToken refreshes when the token is near expiry', async () => {
    backend.login.mockResolvedValue({ idToken: 'id-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 1000 });
    backend.refresh.mockResolvedValue({ idToken: 'id-2', refreshToken: 'refresh-2', expiresAt: Date.now() + 3600_000 });
    const { login, getIdToken } = await freshSession();
    await login('jakub', 'devpass');
    expect(await getIdToken()).toBe('id-2');
  });

  it('getIdToken(true) forces a refresh even when not near expiry, and logs out when the refresh token is rejected', async () => {
    backend.login.mockResolvedValue({ idToken: 'id-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 3600_000 });
    const { login, getIdToken, isAuthenticated, AuthRejectedError } = await freshSession();
    backend.refresh.mockRejectedValue(new AuthRejectedError('refresh token revoked'));
    await login('jakub', 'devpass');
    expect(await getIdToken(true)).toBeNull();
    expect(isAuthenticated.value).toBe(false);
  });

  it('getIdToken keeps the session when a refresh fails for a transient reason (e.g. offline)', async () => {
    backend.login.mockResolvedValue({ idToken: 'id-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 1000 });
    backend.refresh.mockRejectedValue(new TypeError('Failed to fetch'));
    const { login, getIdToken, isAuthenticated } = await freshSession();
    await login('jakub', 'devpass');
    expect(await getIdToken()).toBeNull();
    expect(isAuthenticated.value).toBe(true);
    expect(localStorage.getItem('animal-nutrition-tracker:auth')).toContain('id-1');
  });

  it('returns null from getIdToken when never logged in', async () => {
    const { getIdToken } = await freshSession();
    expect(await getIdToken()).toBeNull();
  });
});
