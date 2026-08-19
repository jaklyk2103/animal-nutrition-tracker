export interface VerifiedUser {
  sub: string;
  email: string;
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedUser>;
}

export class InvalidTokenError extends Error {}
