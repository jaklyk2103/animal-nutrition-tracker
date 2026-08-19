import jwt from 'jsonwebtoken';
import { InvalidTokenError, type TokenVerifier, type VerifiedUser } from './tokenVerifier';

export const LOCAL_TOKEN_TTL_SECONDS = 60 * 60;

export function signLocalToken(
  user: VerifiedUser,
  secret: string,
  ttlSeconds: number = LOCAL_TOKEN_TTL_SECONDS
): string {
  return jwt.sign(user, secret, { expiresIn: ttlSeconds });
}

export function verifyLocalToken(token: string, secret: string): VerifiedUser {
  try {
    const payload = jwt.verify(token, secret) as VerifiedUser;
    return { sub: payload.sub, email: payload.email };
  } catch {
    throw new InvalidTokenError('Invalid local token');
  }
}

export function createLocalTokenVerifier(secret: string): TokenVerifier {
  return {
    async verify(token: string): Promise<VerifiedUser> {
      return verifyLocalToken(token, secret);
    },
  };
}
