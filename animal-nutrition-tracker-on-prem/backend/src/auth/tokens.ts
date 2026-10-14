import jwt from 'jsonwebtoken';

export const TOKEN_TTL_SECONDS = 60 * 60;

export interface VerifiedUser {
  sub: string;
  email: string;
}

export class InvalidTokenError extends Error {}

export function signToken(user: VerifiedUser, secret: string, ttlSeconds: number = TOKEN_TTL_SECONDS): string {
  return jwt.sign({ sub: user.sub, email: user.email }, secret, { expiresIn: ttlSeconds });
}

export function verifyToken(token: string, secret: string): VerifiedUser {
  try {
    const payload = jwt.verify(token, secret) as VerifiedUser;
    return { sub: payload.sub, email: payload.email };
  } catch {
    throw new InvalidTokenError('Invalid token');
  }
}
