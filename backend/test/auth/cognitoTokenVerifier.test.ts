import { describe, it, expect, vi } from 'vitest';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { createCognitoTokenVerifier } from '../../src/auth/cognitoTokenVerifier';
import { InvalidTokenError } from '../../src/auth/tokenVerifier';

vi.mock('aws-jwt-verify', () => ({
  CognitoJwtVerifier: { create: vi.fn() },
}));

describe('createCognitoTokenVerifier', () => {
  it('maps a valid payload to a VerifiedUser', async () => {
    const verify = vi.fn(async () => ({ sub: 'abc-123', email: 'jakub@example.com' }));
    vi.mocked(CognitoJwtVerifier.create).mockReturnValue({ verify } as never);

    const verifier = createCognitoTokenVerifier({ userPoolId: 'pool-1', clientId: 'client-1' });
    await expect(verifier.verify('some-token')).resolves.toEqual({
      sub: 'abc-123',
      email: 'jakub@example.com',
    });
    expect(CognitoJwtVerifier.create).toHaveBeenCalledWith({
      userPoolId: 'pool-1',
      tokenUse: 'id',
      clientId: 'client-1',
    });
  });

  it('rejects with InvalidTokenError when the underlying verifier rejects', async () => {
    const verify = vi.fn(async () => {
      throw new Error('bad signature');
    });
    vi.mocked(CognitoJwtVerifier.create).mockReturnValue({ verify } as never);

    const verifier = createCognitoTokenVerifier({ userPoolId: 'pool-1', clientId: 'client-1' });
    await expect(verifier.verify('bad-token')).rejects.toThrow(InvalidTokenError);
  });

  it('rejects with InvalidTokenError when email claim is missing', async () => {
    const verify = vi.fn(async () => ({ sub: 'abc-123' }));
    vi.mocked(CognitoJwtVerifier.create).mockReturnValue({ verify } as never);

    const verifier = createCognitoTokenVerifier({ userPoolId: 'pool-1', clientId: 'client-1' });
    await expect(verifier.verify('token-without-email')).rejects.toThrow(InvalidTokenError);
  });
});
