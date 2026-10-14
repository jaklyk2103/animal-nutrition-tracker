export interface AuthTokens {
  idToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface AuthBackend {
  login(username: string, password: string): Promise<AuthTokens>;
  refresh(refreshToken: string): Promise<AuthTokens>;
}

export class AuthRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthRejectedError';
  }
}
