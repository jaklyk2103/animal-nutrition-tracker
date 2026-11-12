import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK, type JWTVerifyGetKey } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTokenVerifier, type VerifyToken } from './tokenVerifier';

const issuer = 'http://localhost:8445/realms/animal-nutrition-tracker';
const clientId = 'animal-nutrition-tracker-frontend';

type KeyPair = Awaited<ReturnType<typeof generateKeyPair>>;

let trustedKeyPair: KeyPair;
let foreignKeyPair: KeyPair;
let verify: VerifyToken;

async function toKeySet(keyPair: KeyPair): Promise<JWTVerifyGetKey> {
  const jwk: JWK = { ...(await exportJWK(keyPair.publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  return createLocalJWKSet({ keys: [jwk] });
}

interface SignOptions {
  iss?: string;
  azp?: string;
  expiresAt?: number | string;
  keyPair?: KeyPair;
  claims?: Record<string, unknown>;
}

function sign({ iss = issuer, azp = clientId, expiresAt = '5m', keyPair, claims }: SignOptions = {}): Promise<string> {
  return new SignJWT({ azp, preferred_username: 'jakub', email: 'jakub@example.com', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setSubject('user-1')
    .setIssuer(iss)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign((keyPair ?? trustedKeyPair).privateKey);
}

beforeAll(async () => {
  trustedKeyPair = await generateKeyPair('RS256');
  foreignKeyPair = await generateKeyPair('RS256');
  verify = createTokenVerifier({ issuer, clientId, keys: await toKeySet(trustedKeyPair) });
});

describe('createTokenVerifier', () => {
  it('accepts a valid token', async () => {
    await expect(verify(await sign())).resolves.toMatchObject({
      sub: 'user-1',
      preferred_username: 'jakub',
      email: 'jakub@example.com',
    });
  });

  it('rejects a wrong issuer', async () => {
    await expect(verify(await sign({ iss: 'http://evil/realms/animal-nutrition-tracker' }))).rejects.toThrow();
  });

  it('rejects a token issued to another client', async () => {
    await expect(verify(await sign({ azp: 'other-client' }))).rejects.toThrow();
  });

  it('rejects an expired token', async () => {
    const expiredAt = Math.floor(Date.now() / 1000) - 3600;
    await expect(verify(await sign({ expiresAt: expiredAt }))).rejects.toThrow();
  });

  it('rejects a token signed by another key', async () => {
    await expect(verify(await sign({ keyPair: foreignKeyPair }))).rejects.toThrow();
  });

  it('rejects a token without a username claim', async () => {
    await expect(verify(await sign({ claims: { preferred_username: undefined } }))).rejects.toThrow();
  });

  it('rejects a malformed token', async () => {
    await expect(verify('not.a.jwt')).rejects.toThrow();
  });
});
