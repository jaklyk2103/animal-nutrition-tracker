import { randomUUID } from 'node:crypto';
import pg from 'pg';

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Dates.
pg.types.setTypeParser(1082, (value: string) => value);

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS entries (
  id                  text PRIMARY KEY,
  role                text NOT NULL CHECK (role IN ('prepared', 'consumed', 'excreted')),
  type                text NOT NULL CHECK (type IN ('FOOD', 'DRINK', 'SNACK', 'PEE', 'POOP', 'VOMIT')),
  description         text NOT NULL,
  netto_weight_grams  double precision CHECK (netto_weight_grams >= 0),
  gross_weight_grams  double precision CHECK (gross_weight_grams > 0),
  piece_count         double precision CHECK (piece_count > 0),
  logged_at           timestamptz NOT NULL,
  day                 date
);
CREATE INDEX IF NOT EXISTS entries_logged_at_idx ON entries (logged_at DESC);
CREATE INDEX IF NOT EXISTS entries_label_idx ON entries (type, description, logged_at DESC);

CREATE TABLE IF NOT EXISTS animals (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  species     text NOT NULL DEFAULT 'cat',
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE animals ADD COLUMN IF NOT EXISTS kcal_per_100g_dry double precision NOT NULL DEFAULT 350 CHECK (kcal_per_100g_dry >= 0);
ALTER TABLE animals ADD COLUMN IF NOT EXISTS kcal_per_100g_wet double precision NOT NULL DEFAULT 100 CHECK (kcal_per_100g_wet >= 0);
ALTER TABLE animals ADD COLUMN IF NOT EXISTS water_percent_dry double precision NOT NULL DEFAULT 6 CHECK (water_percent_dry BETWEEN 0 AND 100);
ALTER TABLE animals ADD COLUMN IF NOT EXISTS water_percent_wet double precision NOT NULL DEFAULT 75 CHECK (water_percent_wet BETWEEN 0 AND 100);
CREATE TABLE IF NOT EXISTS animal_members (
  animal_id   text NOT NULL REFERENCES animals (id) ON DELETE CASCADE,
  email       text NOT NULL,
  user_sub    text,
  role        text NOT NULL CHECK (role IN ('owner', 'member')),
  status      text NOT NULL CHECK (status IN ('pending', 'active')),
  invited_by  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (animal_id, email)
);
CREATE INDEX IF NOT EXISTS animal_members_sub_idx ON animal_members (user_sub);

ALTER TABLE entries ADD COLUMN IF NOT EXISTS animal_id text REFERENCES animals (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS entries_animal_logged_at_idx ON entries (animal_id, logged_at DESC);
CREATE INDEX IF NOT EXISTS entries_animal_label_idx ON entries (animal_id, type, description, logged_at DESC);

-- Excretion entries (role 'excreted', type PEE/POOP/VOMIT): widen the checks of tables created before they existed.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'entries'::regclass AND conname = 'entries_role_check' AND pg_get_constraintdef(oid) LIKE '%excreted%') THEN
    ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_role_check;
    ALTER TABLE entries ADD CONSTRAINT entries_role_check CHECK (role IN ('prepared', 'consumed', 'excreted'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'entries'::regclass AND conname = 'entries_type_check' AND pg_get_constraintdef(oid) LIKE '%VOMIT%') THEN
    ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_type_check;
    ALTER TABLE entries ADD CONSTRAINT entries_type_check CHECK (type IN ('FOOD', 'DRINK', 'SNACK', 'PEE', 'POOP', 'VOMIT'));
  END IF;
END $$;
`;

/** Describes the animal that entries logged before the app supported several animals belong to. */
export interface LegacyAnimal {
  name: string;
  ownerEmail: string;
  memberEmails: string[];
}

export function legacyAnimalFromEnv(env: NodeJS.ProcessEnv): LegacyAnimal | undefined {
  const name = env.LEGACY_ANIMAL_NAME?.trim();
  const ownerEmail = env.LEGACY_OWNER_EMAIL?.trim().toLowerCase();
  if (!name || !ownerEmail) return undefined;
  const memberEmails = (env.LEGACY_MEMBER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== '' && email !== ownerEmail);
  return { name, ownerEmail, memberEmails };
}

export function createPool(connectionString: string): pg.Pool {
  return new pg.Pool({ connectionString });
}

/** Moves entries without an animal onto the legacy animal, then makes the column mandatory. */
export async function adoptLegacyEntries(pool: pg.Pool, legacy?: LegacyAnimal): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ orphans: string }>(
      'SELECT count(*) AS orphans FROM entries WHERE animal_id IS NULL'
    );
    if (Number(rows[0].orphans) > 0) {
      if (!legacy) {
        throw new Error(
          'Entries without an animal exist. Set LEGACY_ANIMAL_NAME and LEGACY_OWNER_EMAIL (and optionally ' +
            'LEGACY_MEMBER_EMAILS) so they can be assigned to it.'
        );
      }
      const animalId = randomUUID();
      await client.query(`INSERT INTO animals (id, name, species) VALUES ($1, $2, 'cat')`, [animalId, legacy.name]);
      await client.query(
        `INSERT INTO animal_members (animal_id, email, role, status) VALUES ($1, $2, 'owner', 'active')`,
        [animalId, legacy.ownerEmail]
      );
      for (const email of legacy.memberEmails) {
        await client.query(
          `INSERT INTO animal_members (animal_id, email, role, status, invited_by)
           VALUES ($1, $2, 'member', 'active', $3)`,
          [animalId, email, legacy.ownerEmail]
        );
      }
      await client.query('UPDATE entries SET animal_id = $1 WHERE animal_id IS NULL', [animalId]);
    }
    await client.query('ALTER TABLE entries ALTER COLUMN animal_id SET NOT NULL');
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function migrate(
  pool: pg.Pool,
  legacy?: LegacyAnimal,
  attempts = 30,
  delayMs = 1000
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(SCHEMA);
      await adoptLegacyEntries(pool, legacy);
      return;
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.log(`Database not ready (attempt ${attempt}/${attempts}), retrying...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
