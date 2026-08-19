import { Router, type Request, type Response } from 'express';
import { InvalidTokenError, type VerifiedUser } from './tokenVerifier';
import { signLocalToken, verifyLocalToken } from './localTokenVerifier';

export interface LocalUser extends VerifiedUser {
  password: string;
}

export function parseLocalUsers(raw: string): LocalUser[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry) => {
      const [email, password] = entry.split(':');
      return { sub: email, email, password };
    });
}

export function createLocalAuthRouter({ users, secret }: { users: LocalUser[]; secret: string }): Router {
  const router = Router();

  router.post('/auth/login', (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    const user = users.find((u) => u.email === username && u.password === password);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const identity: VerifiedUser = { sub: user.sub, email: user.email };
    res.json({ idToken: signLocalToken(identity, secret), refreshToken: signLocalToken(identity, secret) });
  });

  router.post('/auth/refresh', (req: Request, res: Response) => {
    const { refreshToken } = req.body ?? {};
    try {
      const identity = verifyLocalToken(refreshToken, secret);
      res.json({ idToken: signLocalToken(identity, secret), refreshToken: signLocalToken(identity, secret) });
    } catch (error) {
      if (error instanceof InvalidTokenError) {
        res.status(401).json({ error: 'Invalid refresh token' });
        return;
      }
      throw error;
    }
  });

  return router;
}
