import type { NextFunction, Request, Response } from 'express';
import { InvalidTokenError, verifyToken, type VerifiedUser } from './tokens';

declare module 'express-serve-static-core' {
  interface Request {
    user?: VerifiedUser;
  }
}

export function createAuthMiddleware(secret: string) {
  return function authMiddleware(req: Request, res: Response, next: NextFunction): void {
    const header = req.header('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
    if (!token) {
      res.status(401).json({ error: 'Missing bearer token' });
      return;
    }
    try {
      req.user = verifyToken(token, secret);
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
