import { toLocalDateString, type ConsumptionTotal, type Entry, type EntryWithRole, type Role } from '../../src/entries';
import type { EntryRepository } from '../../src/repository';

export type StoredEntry = EntryWithRole & { animalId: string };

export function createMemoryRepository(): EntryRepository & { rows: StoredEntry[] } {
  const rows: StoredEntry[] = [];
  const strip = ({ role: _role, animalId: _animalId, ...entry }: StoredEntry): Entry => entry;
  const day = (e: Entry, tz: number) => e.day ?? toLocalDateString(e.timestamp, tz);
  const byTimeDesc = (a: Entry, b: Entry) => b.timestamp.localeCompare(a.timestamp);
  const of = (animalId: string) => rows.filter((r) => r.animalId === animalId);

  return {
    rows,
    async findById(animalId, role, id) {
      const row = of(animalId).find((r) => r.role === role && r.id === id);
      return row && strip(row);
    },
    async recentLabels(animalId, type, since) {
      const labels: string[] = [];
      for (const r of of(animalId).sort(byTimeDesc)) {
        if (r.type === type && r.timestamp >= since.toISOString() && !labels.includes(r.description)) {
          labels.push(r.description);
        }
      }
      return labels;
    },
    async findChainPredecessor(animalId, type, description, before, excludeId) {
      const found = of(animalId)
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
    async forDate(animalId, date, tz) {
      return of(animalId)
        .filter((r) => day(r, tz) === date)
        .sort(byTimeDesc)
        .map(({ animalId: _animalId, ...entry }): EntryWithRole => entry);
    },
    async consumptionTotals(animalId, tz) {
      const totals = new Map<string, ConsumptionTotal>();
      for (const r of of(animalId).filter((x) => x.role === 'consumed')) {
        const date = day(r, tz);
        const key = `${date}|${r.type}|${r.description}`;
        const total = totals.get(key) ?? { date, type: r.type, description: r.description, grams: 0, pieceCount: 0 };
        total.grams += r.nettoWeightGrams ?? 0;
        total.pieceCount += r.pieceCount ?? 0;
        totals.set(key, total);
      }
      return [...totals.values()];
    },
    async insert(animalId, role: Role, entry) {
      rows.push({ ...entry, role, animalId });
      return entry;
    },
    async update(animalId, role, id, payload, timestamp) {
      const index = rows.findIndex((r) => r.animalId === animalId && r.role === role && r.id === id);
      if (index === -1) return undefined;
      const { day: existingDay, timestamp: existingTs } = rows[index];
      rows[index] = { id, role, animalId, timestamp: timestamp ?? existingTs, ...(existingDay && { day: existingDay }), ...payload };
      return strip(rows[index]);
    },
    async delete(animalId, role, id) {
      const index = rows.findIndex((r) => r.animalId === animalId && r.role === role && r.id === id);
      if (index === -1) return false;
      rows.splice(index, 1);
      return true;
    },
  };
}
