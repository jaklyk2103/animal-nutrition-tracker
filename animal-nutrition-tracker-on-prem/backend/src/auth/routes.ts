import { Router, type NextFunction, type Request, type Response } from 'express';
import { InvalidTokenError, signToken, verifyToken, type VerifiedUser } from './tokens';
import type { UserStore } from './users';

export function createAuthRouter({ users, secret }: { users: UserStore; secret: string }): Router {
  const router = Router();

  const issueTokens = (identity: VerifiedUser) => ({
    idToken: signToken(identity, secret),
    refreshToken: signToken(identity, secret),
  });

  router.post('/auth/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { username, password } = req.body ?? {};
      if (typeof username !== 'string' || typeof password !== 'string' || !(await users.verifyCredentials(username, password))) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }
      res.json(issueTokens({ sub: username, email: username }));
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/refresh', (req: Request, res: Response) => {
    try {
      res.json(issueTokens(verifyToken(req.body?.refreshToken, secret)));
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
