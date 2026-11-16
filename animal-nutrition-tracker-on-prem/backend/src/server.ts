import path from 'node:path';
import { createApp } from './app';
import { createPool, legacyAnimalFromEnv, migrate } from './db';
import { createPgRepository } from './pgRepository';
import { createPgAnimalRepository } from './pgAnimalRepository';
import { createRemoteKeys, createTokenVerifier } from './auth/tokenVerifier';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

const port = Number(process.env.PORT ?? 3001);
const staticDir = process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : undefined;

const pool = createPool(requireEnv('DATABASE_URL'));
await migrate(pool, legacyAnimalFromEnv(process.env));

const verifyToken = createTokenVerifier({
  issuer: requireEnv('KEYCLOAK_ISSUER_URL'),
  clientId: requireEnv('KEYCLOAK_CLIENT_ID'),
  keys: createRemoteKeys(requireEnv('KEYCLOAK_JWKS_URL')),
});

const app = createApp({
  repo: createPgRepository(pool),
  animals: createPgAnimalRepository(pool),
  verifyToken,
  staticDir,
});
const server = app.listen(port, () => {
  console.log(`API listening on port ${port}${staticDir ? ` (serving frontend from ${staticDir})` : ''}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => void pool.end().then(() => process.exit(0)));
  });
}
