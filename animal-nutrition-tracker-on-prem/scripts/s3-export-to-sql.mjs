#!/usr/bin/env node
// Converts the AWS version's data.json ({ prepared: [...], consumed: [...] }) into SQL for the `entries` table.
// Idempotent (ON CONFLICT DO NOTHING). Usage:
//   node scripts/s3-export-to-sql.mjs data.json | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U nutrition nutrition
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const str = (v) => `'${String(v).replaceAll("'", "''")}'`;
const num = (v) => (v === undefined || v === null ? 'NULL' : String(Number(v)));
const problems = [];
const values = [];

for (const role of ['prepared', 'consumed']) {
  for (const e of data[role] ?? []) {
    const bad =
      !e.id ||
      !['FOOD', 'DRINK', 'SNACK'].includes(e.type) ||
      typeof e.description !== 'string' ||
      Number.isNaN(new Date(e.timestamp).getTime()) ||
      (e.nettoWeightGrams !== undefined && !(e.nettoWeightGrams >= 0)) ||
      (e.grossWeightGrams !== undefined && !(e.grossWeightGrams > 0)) ||
      (e.pieceCount !== undefined && !(e.pieceCount > 0));
    if (bad) {
      problems.push(`${role}: ${JSON.stringify(e)}`);
      continue;
    }
    values.push(
      `(${str(e.id)}, ${str(role)}, ${str(e.type)}, ${str(e.description)}, ${num(e.nettoWeightGrams)}, ${num(e.grossWeightGrams)}, ${num(e.pieceCount)}, ${str(e.timestamp)}, ${e.day ? str(e.day) : 'NULL'})`
    );
  }
}

if (problems.length) {
  console.error(`Skipped ${problems.length} invalid entries:\n${problems.join('\n')}`);
}
console.error(`Converted ${values.length} entries`);
console.log('BEGIN;');
console.log(
  `INSERT INTO entries (id, role, type, description, netto_weight_grams, gross_weight_grams, piece_count, logged_at, day) VALUES\n${values.join(',\n')}\nON CONFLICT (id) DO NOTHING;`
);
console.log('COMMIT;');
