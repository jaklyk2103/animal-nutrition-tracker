import pg from 'pg';

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Dates.
pg.types.setTypeParser(1082, (value: string) => value);

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS entries (
  id                  text PRIMARY KEY,
  role                text NOT NULL CHECK (role IN ('prepared', 'consumed')),
  type                text NOT NULL CHECK (type IN ('FOOD', 'DRINK', 'SNACK')),
  description         text NOT NULL,
  netto_weight_grams  double precision CHECK (netto_weight_grams >= 0),
  gross_weight_grams  double precision CHECK (gross_weight_grams > 0),
  piece_count         double precision CHECK (piece_count > 0),
  logged_at           timestamptz NOT NULL,
  day                 date
);
CREATE INDEX IF NOT EXISTS entries_logged_at_idx ON entries (logged_at DESC);
CREATE INDEX IF NOT EXISTS entries_label_idx ON entries (type, description, logged_at DESC);

CREATE TABLE IF NOT EXISTS users (
  email          text PRIMARY KEY,
  password_hash  text NOT NULL
);
`;

export function createPool(connectionString: string): pg.Pool {
  return new pg.Pool({ connectionString });
}

export async function migrate(pool: pg.Pool, attempts = 30, delayMs = 1000): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(SCHEMA);
      return;
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.log(`Database not ready (attempt ${attempt}/${attempts}), retrying...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
