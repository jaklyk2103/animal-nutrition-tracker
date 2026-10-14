import type { NextFunction, Request, Response } from 'express';
import { InvalidTokenError, type TokenVerifier, type VerifiedUser } from './tokenVerifier';

declare module 'express-serve-static-core' {
  interface Request {
    user?: VerifiedUser;
  }
}

export function createAuthMiddleware(tokenVerifier: TokenVerifier) {
  return async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
    const header = req.header('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
    if (!token) {
      res.status(401).json({ error: 'Missing bearer token' });
      return;
    }
    try {
      req.user = await tokenVerifier.verify(token);
      next();
    } catch (error) {
      if (error instanceof InvalidTokenError) {
        res.status(401).json({ error: 'Invalid token' });
        return;
      }
      next(error);
    }
  };
}
