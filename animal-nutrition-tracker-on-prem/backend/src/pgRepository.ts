import type { Pool } from 'pg';
import type { ConsumptionTotal, Entry, EntryPayload, EntryType, EntryWithRole, Role } from './entries';
import type { EntryRepository } from './repository';

interface EntryRow {
  id: string;
  role: Role;
  type: EntryType;
  description: string;
  netto_weight_grams: number | null;
  gross_weight_grams: number | null;
  piece_count: number | null;
  logged_at: Date;
  day: string | null;
}

const COLUMNS = 'id, role, type, description, netto_weight_grams, gross_weight_grams, piece_count, logged_at, day';

// Day an entry belongs to: the explicit `day` if set, otherwise the timestamp shifted to the client's timezone.
// $1 is always the client's tzOffsetMinutes (as returned by Date#getTimezoneOffset).
const EFFECTIVE_DAY = `COALESCE(day, ((logged_at - make_interval(mins => $1::int)) AT TIME ZONE 'UTC')::date)`;

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    timestamp: row.logged_at.toISOString(),
    ...(row.day !== null && { day: row.day }),
    type: row.type,
    description: row.description,
    ...(row.netto_weight_grams !== null && { nettoWeightGrams: row.netto_weight_grams }),
    ...(row.gross_weight_grams !== null && { grossWeightGrams: row.gross_weight_grams }),
    ...(row.piece_count !== null && { pieceCount: row.piece_count }),
  };
}

export function createPgRepository(pool: Pool): EntryRepository {
  return {
    async findById(role, id) {
      const { rows } = await pool.query<EntryRow>(`SELECT ${COLUMNS} FROM entries WHERE role = $1 AND id = $2`, [
        role,
        id,
      ]);
      return rows[0] && toEntry(rows[0]);
    },

    async recentLabels(type, since) {
      const { rows } = await pool.query<{ description: string }>(
        `SELECT description FROM entries WHERE type = $1 AND logged_at >= $2
         GROUP BY description ORDER BY MAX(logged_at) DESC`,
        [type, since]
      );
      return rows.map((r) => r.description);
    },

    async findChainPredecessor(type, description, before, excludeId) {
      const { rows } = await pool.query<EntryRow>(
        `SELECT ${COLUMNS} FROM entries
         WHERE type = $1 AND description = $2 AND gross_weight_grams IS NOT NULL
           AND logged_at < $3 AND ($4::text IS NULL OR id <> $4::text)
         ORDER BY logged_at DESC LIMIT 1`,
        [type, description, before, excludeId ?? null]
      );
      return rows[0] && toEntry(rows[0]);
    },

    async forDate(date, tzOffsetMinutes) {
      const { rows } = await pool.query<EntryRow>(
        `SELECT ${COLUMNS} FROM entries WHERE ${EFFECTIVE_DAY} = $2::date ORDER BY logged_at DESC`,
        [tzOffsetMinutes, date]
      );
      return rows.map((row): EntryWithRole => ({ ...toEntry(row), role: row.role }));
    },

    async consumptionTotals(tzOffsetMinutes) {
      const { rows } = await pool.query<{
        date: string;
        type: EntryType;
        description: string;
        grams: number;
        piece_count: number;
      }>(
        `SELECT ${EFFECTIVE_DAY}::text AS date, type, description,
                COALESCE(SUM(netto_weight_grams), 0) AS grams, COALESCE(SUM(piece_count), 0) AS piece_count
         FROM entries WHERE role = 'consumed' GROUP BY 1, type, description`,
        [tzOffsetMinutes]
      );
      return rows.map((r): ConsumptionTotal => ({
        date: r.date,
        type: r.type,
        description: r.description,
        grams: Number(r.grams),
        pieceCount: Number(r.piece_count),
      }));
    },

    async insert(role, entry) {
      await pool.query(
        `INSERT INTO entries (id, role, type, description, netto_weight_grams, gross_weight_grams, piece_count, logged_at, day)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          entry.id,
          role,
          entry.type,
          entry.description,
          entry.nettoWeightGrams ?? null,
          entry.grossWeightGrams ?? null,
          entry.pieceCount ?? null,
          entry.timestamp,
          entry.day ?? null,
        ]
      );
      return entry;
    },

    async update(role, id, payload: EntryPayload, timestamp) {
      const { rows } = await pool.query<EntryRow>(
        `UPDATE entries SET type = $3, description = $4, netto_weight_grams = $5, gross_weight_grams = $6,
                piece_count = $7, logged_at = COALESCE($8::timestamptz, logged_at)
         WHERE role = $1 AND id = $2 RETURNING ${COLUMNS}`,
        [
          role,
          id,
          payload.type,
          payload.description,
          payload.nettoWeightGrams ?? null,
          payload.grossWeightGrams ?? null,
          payload.pieceCount ?? null,
          timestamp ?? null,
        ]
      );
      return rows[0] && toEntry(rows[0]);
    },

    async delete(role, id) {
      const result = await pool.query('DELETE FROM entries WHERE role = $1 AND id = $2', [role, id]);
      return (result.rowCount ?? 0) > 0;
    },
  };
}
