export const ROLES = ['prepared', 'consumed'] as const;
export type Role = (typeof ROLES)[number];

export const TYPES = ['FOOD', 'DRINK', 'SNACK'] as const;
export type EntryType = (typeof TYPES)[number];

export const SNACK_DESCRIPTIONS = ['wątrobka', 'perliczka', 'dentabite'] as const;

export const RECENT_LABEL_WINDOW_HOURS = 24;

export class ValidationError extends Error {}
export class NotFoundError extends Error {}

export interface EntryPayload {
  type: EntryType;
  description: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
  pieceCount?: number;
}

export interface Entry extends EntryPayload {
  id: string;
  timestamp: string;
  day?: string;
}

export interface EntryWithRole extends Entry {
  role: Role;
}

export interface Data {
  prepared: Entry[];
  consumed: Entry[];
}

export interface LabelAmount {
  description: string;
  grams: number;
}

export interface SnackAmount {
  description: string;
  pieceCount: number;
}

export interface SummaryRow {
  date: string;
  food: LabelAmount[];
  drink: LabelAmount[];
  snacks: SnackAmount[];
}

export function isValidRole(role: string): role is Role {
  return (ROLES as readonly string[]).includes(role);
}

export function isValidType(type: unknown): type is EntryType {
  return (TYPES as readonly unknown[]).includes(type);
}

function isValidSnackDescription(description: string): boolean {
  return (SNACK_DESCRIPTIONS as readonly string[]).includes(description);
}

export function isValidTimestamp(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime());
}

export function isValidDayString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(new Date(value).getTime())
  );
}

export function toLocalDateString(timestamp: string, tzOffsetMinutes: number): string {
  const utcMs = new Date(timestamp).getTime();
  const localMs = utcMs - tzOffsetMinutes * 60_000;
  return new Date(localMs).toISOString().slice(0, 10);
}

export function emptyData(): Data {
  return { prepared: [], consumed: [] };
}

function allEntries(data: Data): EntryWithRole[] {
  return [
    ...data.prepared.map((e) => ({ ...e, role: 'prepared' as const })),
    ...data.consumed.map((e) => ({ ...e, role: 'consumed' as const })),
  ];
}

export function recentLabels(
  data: Data,
  type: EntryType,
  now: Date,
  windowHours: number = RECENT_LABEL_WINDOW_HOURS
): string[] {
  const cutoff = new Date(now.getTime() - windowHours * 60 * 60 * 1000).toISOString();
  const sorted = allEntries(data)
    .filter((e) => e.type === type && e.timestamp >= cutoff)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const seen: string[] = [];
  for (const e of sorted) {
    if (!seen.includes(e.description)) {
      seen.push(e.description);
    }
  }
  return seen;
}

function findChainPredecessor(
  data: Data,
  type: EntryType,
  description: string,
  beforeTimestamp: string,
  excludeId?: string
): Entry | undefined {
  const candidates = allEntries(data)
    .filter(
      (e) =>
        e.type === type &&
        e.description === description &&
        e.grossWeightGrams !== undefined &&
        e.id !== excludeId &&
        e.timestamp < beforeTimestamp
    )
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return candidates[0];
}

export function validateEntryPayload(
  role: string,
  payload: unknown,
  data: Data,
  options: { excludeId?: string; now?: Date; entryTimestamp?: string } = {}
): EntryPayload {
  if (!isValidRole(role)) {
    throw new ValidationError(`Unknown role: ${role}`);
  }
  const { type, description, nettoWeightGrams, grossWeightGrams, pieceCount } = (payload ?? {}) as Record<
    string,
    unknown
  >;

  if (!isValidType(type)) {
    throw new ValidationError('type must be FOOD, DRINK or SNACK');
  }
  if (typeof description !== 'string' || description.trim() === '') {
    throw new ValidationError('description is required and must be a non-empty string');
  }
  const trimmedDescription = description.trim();

  if (type === 'SNACK') {
    if (role !== 'consumed') {
      throw new ValidationError('snack entries can only be logged as consumed');
    }
    if (!isValidSnackDescription(trimmedDescription)) {
      throw new ValidationError(`description must be one of: ${SNACK_DESCRIPTIONS.join(', ')}`);
    }
    if (nettoWeightGrams !== undefined || grossWeightGrams !== undefined) {
      throw new ValidationError('snack entries cannot have a weight');
    }
    if (typeof pieceCount !== 'number' || !Number.isFinite(pieceCount) || pieceCount <= 0) {
      throw new ValidationError('pieceCount must be a positive number');
    }
    return { type, description: trimmedDescription, pieceCount };
  }

  const hasNetto = nettoWeightGrams !== undefined;
  const hasGross = grossWeightGrams !== undefined;
  if (hasNetto === hasGross) {
    throw new ValidationError('exactly one of nettoWeightGrams or grossWeightGrams is required');
  }

  if (hasNetto && (typeof nettoWeightGrams !== 'number' || !Number.isFinite(nettoWeightGrams) || nettoWeightGrams <= 0)) {
    throw new ValidationError('nettoWeightGrams must be a positive number');
  }
  if (hasGross && (typeof grossWeightGrams !== 'number' || !Number.isFinite(grossWeightGrams) || grossWeightGrams <= 0)) {
    throw new ValidationError('grossWeightGrams must be a positive number');
  }

  if (role === 'consumed') {
    const existingEntry = options.excludeId
      ? data[role].find((e) => e.id === options.excludeId)
      : undefined;
    const descriptionUnchanged = existingEntry?.description === trimmedDescription;
    if (!descriptionUnchanged) {
      const labels = recentLabels(data, type, options.now ?? new Date());
      if (!labels.includes(trimmedDescription)) {
        throw new ValidationError(`description must match a recently used ${type} label`);
      }
    }
  }

  if (hasGross && role === 'consumed') {
    const predecessor = findChainPredecessor(
      data,
      type,
      trimmedDescription,
      options.entryTimestamp ?? options.now?.toISOString() ?? new Date().toISOString(),
      options.excludeId
    );
    if (!predecessor) {
      throw new ValidationError(
        'no previous gross-weight reading found for this label — log a prepared entry with gross weight first, or use netto'
      );
    }
    const computedNetto = predecessor.grossWeightGrams! - (grossWeightGrams as number);
    if (computedNetto < 0) {
      throw new ValidationError('computed consumption is negative — check the weights entered');
    }
    return {
      type,
      description: trimmedDescription,
      nettoWeightGrams: computedNetto,
      grossWeightGrams: grossWeightGrams as number,
    };
  }

  if (hasGross) {
    return { type, description: trimmedDescription, grossWeightGrams: grossWeightGrams as number };
  }

  return { type, description: trimmedDescription, nettoWeightGrams: nettoWeightGrams as number };
}

export function addEntry(
  data: Data,
  role: Role,
  cleanedPayload: EntryPayload,
  { id, timestamp, day }: { id: string; timestamp: string; day?: string }
): { data: Data; entry: Entry } {
  const entry: Entry = { id, timestamp, ...(day !== undefined && { day }), ...cleanedPayload };
  const next: Data = { ...data, [role]: [...data[role], entry] };
  return { data: next, entry };
}

export function updateEntry(
  data: Data,
  role: Role,
  id: string,
  cleanedPayload: EntryPayload,
  options: { timestamp?: string } = {}
): Data {
  const index = data[role].findIndex((e) => e.id === id);
  if (index === -1) {
    throw new NotFoundError(`No ${role} entry with id ${id}`);
  }
  const existing = data[role][index];
  const timestamp = options.timestamp ?? existing.timestamp;
  const updatedEntry: Entry = {
    id,
    timestamp,
    ...(existing.day !== undefined && { day: existing.day }),
    ...cleanedPayload,
  };
  const nextList = [...data[role]];
  nextList[index] = updatedEntry;
  return { ...data, [role]: nextList };
}

export function deleteEntry(data: Data, role: Role, id: string): Data {
  const index = data[role].findIndex((e) => e.id === id);
  if (index === -1) {
    throw new NotFoundError(`No ${role} entry with id ${id}`);
  }
  const nextList = data[role].filter((e) => e.id !== id);
  return { ...data, [role]: nextList };
}

function entryDay(entry: Entry, tzOffsetMinutes: number): string {
  return entry.day ?? toLocalDateString(entry.timestamp, tzOffsetMinutes);
}

export function entriesForDate(data: Data, dateStr: string, tzOffsetMinutes: number = 0): EntryWithRole[] {
  const merged = allEntries(data).filter((e) => entryDay(e, tzOffsetMinutes) === dateStr);
  merged.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return merged;
}

export function computeSummary(data: Data, tzOffsetMinutes: number = 0): SummaryRow[] {
  const byDate = new Map<
    string,
    { food: Map<string, number>; drink: Map<string, number>; snacks: Map<string, number> }
  >();

  for (const entry of data.consumed) {
    const date = entryDay(entry, tzOffsetMinutes);
    const bucket =
      byDate.get(date) ?? { food: new Map<string, number>(), drink: new Map<string, number>(), snacks: new Map<string, number>() };
    if (entry.type === 'SNACK') {
      bucket.snacks.set(entry.description, (bucket.snacks.get(entry.description) ?? 0) + (entry.pieceCount ?? 0));
    } else {
      const labelMap = entry.type === 'FOOD' ? bucket.food : bucket.drink;
      labelMap.set(entry.description, (labelMap.get(entry.description) ?? 0) + (entry.nettoWeightGrams ?? 0));
    }
    byDate.set(date, bucket);
  }

  function toSortedLabelAmounts(labelMap: Map<string, number>): LabelAmount[] {
    return [...labelMap.entries()]
      .map(([description, grams]) => ({ description, grams }))
      .sort((a, b) => b.grams - a.grams);
  }

  function toSortedSnackAmounts(labelMap: Map<string, number>): SnackAmount[] {
    return [...labelMap.entries()]
      .map(([description, pieceCount]) => ({ description, pieceCount }))
      .sort((a, b) => b.pieceCount - a.pieceCount);
  }

  return [...byDate.entries()]
    .map(([date, bucket]) => ({
      date,
      food: toSortedLabelAmounts(bucket.food),
      drink: toSortedLabelAmounts(bucket.drink),
      snacks: toSortedSnackAmounts(bucket.snacks),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
