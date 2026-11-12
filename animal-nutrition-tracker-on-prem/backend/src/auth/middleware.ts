import type { NextFunction, Request, Response } from 'express';
import type { VerifyToken } from './tokenVerifier';

export function createAuthMiddleware(verifyToken: VerifyToken) {
  return async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
    const token = req.header('authorization')?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) {
      res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Missing bearer token' });
      return;
    }
    try {
      res.locals.claims = await verifyToken(token);
    } catch {
      res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Invalid token' });
      return;
    }
    next();
  };
}
