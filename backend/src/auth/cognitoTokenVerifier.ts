import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { InvalidTokenError, type TokenVerifier, type VerifiedUser } from './tokenVerifier';

export function createCognitoTokenVerifier({
  userPoolId,
  clientId,
}: {
  userPoolId: string;
  clientId: string;
}): TokenVerifier {
  const verifier = CognitoJwtVerifier.create({
    userPoolId,
    tokenUse: 'id',
    clientId,
  });

  return {
    async verify(token: string): Promise<VerifiedUser> {
      try {
        const payload = await verifier.verify(token);
        if (typeof payload.email !== 'string') {
          throw new InvalidTokenError('Invalid Cognito token');
        }
        return { sub: String(payload.sub), email: payload.email };
      } catch (error) {
        if (error instanceof InvalidTokenError) {
          throw error;
        }
        throw new InvalidTokenError('Invalid Cognito token');
      }
    },
  };
}
