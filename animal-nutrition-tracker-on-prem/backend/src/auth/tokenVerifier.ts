import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface TokenClaims {
  sub: string;
  preferred_username: string;
  email?: string;
}

export type VerifyToken = (token: string) => Promise<TokenClaims>;

interface TokenVerifierOptions {
  issuer: string;
  clientId: string;
  keys: JWTVerifyGetKey;
}

function toTokenClaims(payload: { sub?: string; preferred_username?: unknown; email?: unknown }): TokenClaims {
  if (!payload.sub || typeof payload.preferred_username !== 'string') {
    throw new Error('token is missing required claims');
  }
  const claims: TokenClaims = { sub: payload.sub, preferred_username: payload.preferred_username };
  if (typeof payload.email === 'string') {
    claims.email = payload.email;
  }
  return claims;
}

export function createTokenVerifier({ issuer, clientId, keys }: TokenVerifierOptions): VerifyToken {
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, { issuer });
    if (payload.azp !== clientId) {
      throw new Error('token was issued to a different client');
    }
    return toTokenClaims(payload);
  };
}

export function createRemoteKeys(jwksUrl: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(jwksUrl));
}
