import { describe, it, expect } from 'vitest';
import {
  signLocalToken,
  verifyLocalToken,
  createLocalTokenVerifier,
} from '../../src/auth/localTokenVerifier';
import { InvalidTokenError } from '../../src/auth/tokenVerifier';

const USER = { sub: 'jakub', email: 'jakub@example.com' };
const SECRET = 'test-secret';

describe('signLocalToken / verifyLocalToken', () => {
  it('round-trips a signed user', () => {
    const token = signLocalToken(USER, SECRET);
    expect(verifyLocalToken(token, SECRET)).toEqual(USER);
  });

  it('throws InvalidTokenError for a token signed with a different secret', () => {
    const token = signLocalToken(USER, 'other-secret');
    expect(() => verifyLocalToken(token, SECRET)).toThrow(InvalidTokenError);
  });

  it('throws InvalidTokenError for a garbage token', () => {
    expect(() => verifyLocalToken('not-a-jwt', SECRET)).toThrow(InvalidTokenError);
  });

  it('throws InvalidTokenError for an expired token', () => {
    const token = signLocalToken(USER, SECRET, -1);
    expect(() => verifyLocalToken(token, SECRET)).toThrow(InvalidTokenError);
  });
});

describe('createLocalTokenVerifier', () => {
  it('verifies a token signed with the same secret', async () => {
    const verifier = createLocalTokenVerifier(SECRET);
    const token = signLocalToken(USER, SECRET);
    await expect(verifier.verify(token)).resolves.toEqual(USER);
  });

  it('rejects with InvalidTokenError for an invalid token', async () => {
    const verifier = createLocalTokenVerifier(SECRET);
    await expect(verifier.verify('garbage')).rejects.toThrow(InvalidTokenError);
  });
});
