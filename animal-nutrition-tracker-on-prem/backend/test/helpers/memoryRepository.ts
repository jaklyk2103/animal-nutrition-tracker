import { toLocalDateString, type ConsumptionTotal, type Entry, type EntryWithRole, type Role } from '../../src/entries';
import type { EntryRepository } from '../../src/repository';
import type { UserStore } from '../../src/auth/users';

export function createMemoryRepository(): EntryRepository & { rows: EntryWithRole[] } {
  const rows: EntryWithRole[] = [];
  const strip = ({ role: _role, ...entry }: EntryWithRole): Entry => entry;
  const day = (e: Entry, tz: number) => e.day ?? toLocalDateString(e.timestamp, tz);
  const byTimeDesc = (a: Entry, b: Entry) => b.timestamp.localeCompare(a.timestamp);

  return {
    rows,
    async findById(role, id) {
      const row = rows.find((r) => r.role === role && r.id === id);
      return row && strip(row);
    },
    async recentLabels(type, since) {
      const labels: string[] = [];
      for (const r of [...rows].sort(byTimeDesc)) {
        if (r.type === type && r.timestamp >= since.toISOString() && !labels.includes(r.description)) {
          labels.push(r.description);
        }
      }
      return labels;
    },
    async findChainPredecessor(type, description, before, excludeId) {
      const found = [...rows]
        .sort(byTimeDesc)
        .find(
          (r) =>
            r.type === type &&
            r.description === description &&
            r.grossWeightGrams !== undefined &&
            r.id !== excludeId &&
            r.timestamp < before
        );
      return found && strip(found);
    },
    async forDate(date, tz) {
      return rows.filter((r) => day(r, tz) === date).sort(byTimeDesc);
    },
    async consumptionTotals(tz) {
      const totals = new Map<string, ConsumptionTotal>();
      for (const r of rows.filter((x) => x.role === 'consumed')) {
        const date = day(r, tz);
        const key = `${date}|${r.type}|${r.description}`;
        const total = totals.get(key) ?? { date, type: r.type, description: r.description, grams: 0, pieceCount: 0 };
        total.grams += r.nettoWeightGrams ?? 0;
        total.pieceCount += r.pieceCount ?? 0;
        totals.set(key, total);
      }
      return [...totals.values()];
    },
    async insert(role: Role, entry) {
      rows.push({ ...entry, role });
      return entry;
    },
    async update(role, id, payload, timestamp) {
      const index = rows.findIndex((r) => r.role === role && r.id === id);
      if (index === -1) return undefined;
      const { day: existingDay, timestamp: existingTs } = rows[index];
      rows[index] = { id, role, timestamp: timestamp ?? existingTs, ...(existingDay && { day: existingDay }), ...payload };
      return strip(rows[index]);
    },
    async delete(role, id) {
      const index = rows.findIndex((r) => r.role === role && r.id === id);
      if (index === -1) return false;
      rows.splice(index, 1);
      return true;
    },
  };
}

export function createMemoryUserStore(users: Record<string, string>): UserStore {
  return {
    async verifyCredentials(email, password) {
      return users[email] === password;
    },
    async upsert(email, password) {
      users[email] = password;
    },
  };
}
