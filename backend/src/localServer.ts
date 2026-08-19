import express, { type Express, type Request, type Response, type NextFunction, type Router } from 'express';
import { createApp } from './app';
import type { Store } from './store';
import type { TokenVerifier } from './auth/tokenVerifier';

function allowAnyOrigin(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

export function createLocalApp(store: Store, tokenVerifier: TokenVerifier, localAuthRouter?: Router): Express {
  const app = express();
  app.use(allowAnyOrigin);
  if (localAuthRouter) {
    app.use(express.json());
    app.use(localAuthRouter);
  }
  app.use(createApp({ store, tokenVerifier }));
  return app;
}
