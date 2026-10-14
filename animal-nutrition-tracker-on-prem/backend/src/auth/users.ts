import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Pool } from 'pg';

export interface UserStore {
  /** Returns true when the credentials are valid. */
  verifyCredentials(email: string, password: string): Promise<boolean>;
  upsert(email: string, password: string): Promise<void>;
}

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, (error, key) => (error ? reject(error) : resolve(key)))
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt)).toString('hex')}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function createPgUserStore(pool: Pool): UserStore {
  return {
    async verifyCredentials(email, password) {
      const { rows } = await pool.query<{ password_hash: string }>(
        'SELECT password_hash FROM users WHERE email = $1',
        [email]
      );
      return rows[0] ? checkPassword(password, rows[0].password_hash) : false;
    },
    async upsert(email, password) {
      await pool.query(
        `INSERT INTO users (email, password_hash) VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
        [email, await hashPassword(password)]
      );
    },
  };
}

/** Parses "email:password,email2:password2" (as used by the AUTH_USERS env var). */
export function parseUsers(raw: string): { email: string; password: string }[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry) => {
      const index = entry.indexOf(':');
      return { email: entry.slice(0, index), password: entry.slice(index + 1) };
    })
    .filter((user) => user.email && user.password);
}
