export interface AuthTokens {
  idToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface AuthBackend {
  login(username: string, password: string): Promise<AuthTokens>;
  refresh(refreshToken: string): Promise<AuthTokens>;
}
