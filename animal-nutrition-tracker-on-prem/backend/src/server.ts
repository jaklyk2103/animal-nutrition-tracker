import path from 'node:path';
import { createApp } from './app';
import { createPool, migrate } from './db';
import { createPgRepository } from './pgRepository';
import { createPgUserStore, parseUsers } from './auth/users';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

const port = Number(process.env.PORT ?? 3001);
const authSecret = requireEnv('AUTH_SECRET');
const staticDir = process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : undefined;

const pool = createPool(requireEnv('DATABASE_URL'));
await migrate(pool);

const users = createPgUserStore(pool);
for (const user of parseUsers(process.env.AUTH_USERS ?? '')) {
  await users.upsert(user.email, user.password);
}

const app = createApp({ repo: createPgRepository(pool), users, authSecret, staticDir });
const server = app.listen(port, () => {
  console.log(`API listening on port ${port}${staticDir ? ` (serving frontend from ${staticDir})` : ''}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => void pool.end().then(() => process.exit(0)));
  });
}
