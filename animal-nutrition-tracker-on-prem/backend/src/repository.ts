import type { ConsumptionTotal, Entry, EntryPayload, EntryType, EntryWithRole, Role } from './entries';

export interface EntryRepository {
  findById(role: Role, id: string): Promise<Entry | undefined>;
  /** Distinct descriptions of the given type logged at or after `since`, newest first. */
  recentLabels(type: EntryType, since: Date): Promise<string[]>;
  /** Latest entry of the same label with a gross weight, logged strictly before `before`. */
  findChainPredecessor(
    type: EntryType,
    description: string,
    before: string,
    excludeId?: string
  ): Promise<Entry | undefined>;
  /** Entries (both roles) whose effective day equals `date`, newest first. */
  forDate(date: string, tzOffsetMinutes: number): Promise<EntryWithRole[]>;
  /** Consumed entries aggregated per effective day, type and description. */
  consumptionTotals(tzOffsetMinutes: number): Promise<ConsumptionTotal[]>;
  insert(role: Role, entry: Entry): Promise<Entry>;
  update(role: Role, id: string, payload: EntryPayload, timestamp?: string): Promise<Entry | undefined>;
  delete(role: Role, id: string): Promise<boolean>;
}
