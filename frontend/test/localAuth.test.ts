import { describe, it, expect, vi, afterEach } from 'vitest';
import { localAuth } from '../src/auth/localAuth';

function mockFetchOnce(body: unknown, { status = 200 }: { status?: number } = {}) {
  global.fetch = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('localAuth', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('login posts credentials and returns tokens with a computed expiresAt', async () => {
    mockFetchOnce({ idToken: 'id-1', refreshToken: 'refresh-1' });
    const before = Date.now();
    const result = await localAuth.login('jakub', 'devpass');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/login'),
      expect.objectContaining({ method: 'POST' })
    );
    expect(result.idToken).toBe('id-1');
    expect(result.refreshToken).toBe('refresh-1');
    expect(result.expiresAt).toBeGreaterThan(before);
  });

  it('login throws on a non-ok response', async () => {
    mockFetchOnce({ error: 'Invalid credentials' }, { status: 401 });
    await expect(localAuth.login('jakub', 'wrong')).rejects.toThrow();
  });

  it('refresh posts the refresh token and returns new tokens', async () => {
    mockFetchOnce({ idToken: 'id-2', refreshToken: 'refresh-2' });
    const result = await localAuth.refresh('refresh-1');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      expect.objectContaining({ method: 'POST' })
    );
    expect(result.idToken).toBe('id-2');
  });
});
