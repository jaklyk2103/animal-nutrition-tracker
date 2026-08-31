import { AuthRejectedError, type AuthBackend, type AuthTokens } from './types';

const region = import.meta.env.VITE_COGNITO_REGION ?? 'eu-central-1';
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID ?? '';
const ENDPOINT = `https://cognito-idp.${region}.amazonaws.com/`;

interface AuthenticationResult {
  IdToken: string;
  RefreshToken?: string;
  ExpiresIn: number;
}

async function initiateAuth(authFlow: string, authParameters: Record<string, string>): Promise<AuthenticationResult> {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth',
    },
    body: JSON.stringify({ AuthFlow: authFlow, ClientId: clientId, AuthParameters: authParameters }),
  });
  const body = await response.json();
  if (!response.ok) {
    const message = body?.message ?? 'Cognito authentication failed';
    if (response.status === 400) {
      throw new AuthRejectedError(message);
    }
    throw new Error(message);
  }
  return body.AuthenticationResult as AuthenticationResult;
}

function toTokens(result: AuthenticationResult, fallbackRefreshToken?: string): AuthTokens {
  return {
    idToken: result.IdToken,
    refreshToken: result.RefreshToken ?? fallbackRefreshToken ?? '',
    expiresAt: Date.now() + result.ExpiresIn * 1000,
  };
}

export const cognitoAuth: AuthBackend = {
  async login(username: string, password: string): Promise<AuthTokens> {
    const result = await initiateAuth('USER_PASSWORD_AUTH', { USERNAME: username, PASSWORD: password });
    return toTokens(result);
  },
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const result = await initiateAuth('REFRESH_TOKEN_AUTH', { REFRESH_TOKEN: refreshToken });
    return toTokens(result, refreshToken);
  },
};
