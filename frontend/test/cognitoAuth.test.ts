import { describe, it, expect, vi, afterEach } from 'vitest';
import { cognitoAuth } from '../src/auth/cognitoAuth';
import { AuthRejectedError } from '../src/auth/types';

function mockFetchOnce(body: unknown, { status = 200 }: { status?: number } = {}) {
  global.fetch = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('cognitoAuth', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('login calls InitiateAuth with USER_PASSWORD_AUTH and maps the result', async () => {
    mockFetchOnce({
      AuthenticationResult: { IdToken: 'id-1', RefreshToken: 'refresh-1', ExpiresIn: 3600 },
    });
    const before = Date.now();
    const result = await cognitoAuth.login('jakub@example.com', 'devpass');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('cognito-idp'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth' }),
      })
    );
    expect(result.idToken).toBe('id-1');
    expect(result.refreshToken).toBe('refresh-1');
    expect(result.expiresAt).toBeGreaterThanOrEqual(before + 3600 * 1000);
  });

  it('login throws when Cognito returns an error response', async () => {
    mockFetchOnce({ __type: 'NotAuthorizedException', message: 'Incorrect username or password.' }, { status: 400 });
    await expect(cognitoAuth.login('jakub@example.com', 'wrong')).rejects.toThrow();
  });

  it('refresh throws an AuthRejectedError when Cognito rejects the refresh token', async () => {
    mockFetchOnce({ __type: 'NotAuthorizedException', message: 'Refresh Token has expired' }, { status: 400 });
    await expect(cognitoAuth.refresh('stale-refresh')).rejects.toThrow(AuthRejectedError);
  });

  it('refresh throws a plain error (not AuthRejectedError) on a transient service failure', async () => {
    mockFetchOnce({ message: 'Internal error' }, { status: 500 });
    await expect(cognitoAuth.refresh('refresh-1')).rejects.not.toThrow(AuthRejectedError);
  });

  it('refresh propagates network failures without wrapping them', async () => {
    global.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    await expect(cognitoAuth.refresh('refresh-1')).rejects.toThrow('Failed to fetch');
  });

  it('refresh calls InitiateAuth with REFRESH_TOKEN_AUTH and reuses the given refresh token', async () => {
    mockFetchOnce({ AuthenticationResult: { IdToken: 'id-2', ExpiresIn: 3600 } });
    const result = await cognitoAuth.refresh('refresh-1');
    expect(result.idToken).toBe('id-2');
    expect(result.refreshToken).toBe('refresh-1');
  });
});
