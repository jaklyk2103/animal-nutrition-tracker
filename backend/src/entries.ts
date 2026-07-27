export const STREAMS = ['food-prepared', 'food-eaten', 'fluid-poured', 'fluid-drunk'] as const;
export type Stream = (typeof STREAMS)[number];

type StreamKey = 'foodPrepared' | 'foodEaten' | 'fluidPoured' | 'fluidDrunk';

const STREAM_TO_KEY: Record<Stream, StreamKey> = {
  'food-prepared': 'foodPrepared',
  'food-eaten': 'foodEaten',
  'fluid-poured': 'fluidPoured',
  'fluid-drunk': 'fluidDrunk',
};

const STREAMS_WITH_DESCRIPTION = new Set<Stream>(['food-prepared', 'fluid-poured']);

export class ValidationError extends Error {}
export class NotFoundError extends Error {}

export interface EntryPayload {
  description?: string;
  amountGrams: number;
}

export interface Entry extends EntryPayload {
  id: string;
  timestamp: string;
}

export interface EntryWithStream extends Entry {
  stream: Stream;
}

export interface Data {
  foodPrepared: Entry[];
  foodEaten: Entry[];
  fluidPoured: Entry[];
  fluidDrunk: Entry[];
}

export interface SummaryRow {
  date: string;
  foodEatenGrams: number;
  fluidDrunkGrams: number;
}

export function isValidStream(stream: string): stream is Stream {
  return (STREAMS as readonly string[]).includes(stream);
}

export function validateEntryPayload(stream: string, payload: unknown): EntryPayload {
  if (!isValidStream(stream)) {
    throw new ValidationError(`Unknown stream: ${stream}`);
  }
  const { amountGrams, description } = (payload ?? {}) as Record<string, unknown>;

  if (typeof amountGrams !== 'number' || !Number.isFinite(amountGrams) || amountGrams <= 0) {
    throw new ValidationError('amountGrams must be a positive number');
  }

  if (STREAMS_WITH_DESCRIPTION.has(stream)) {
    if (typeof description !== 'string' || description.trim() === '') {
      throw new ValidationError('description is required and must be a non-empty string');
    }
    return { description: description.trim(), amountGrams };
  }

  return { amountGrams };
}

export function emptyData(): Data {
  return { foodPrepared: [], foodEaten: [], fluidPoured: [], fluidDrunk: [] };
}

export function addEntry(
  data: Data,
  stream: Stream,
  cleanedPayload: EntryPayload,
  { id, timestamp }: { id: string; timestamp: string }
): { data: Data; entry: Entry } {
  const key = STREAM_TO_KEY[stream];
  const entry: Entry = { id, timestamp, ...cleanedPayload };
  const next: Data = { ...data, [key]: [...data[key], entry] };
  return { data: next, entry };
}

export function updateEntry(data: Data, stream: Stream, id: string, cleanedPayload: EntryPayload): Data {
  const key = STREAM_TO_KEY[stream];
  const index = data[key].findIndex((e) => e.id === id);
  if (index === -1) {
    throw new NotFoundError(`No ${stream} entry with id ${id}`);
  }
  const updatedEntry: Entry = { ...data[key][index], ...cleanedPayload };
  const nextList = [...data[key]];
  nextList[index] = updatedEntry;
  return { ...data, [key]: nextList };
}

export function deleteEntry(data: Data, stream: Stream, id: string): Data {
  const key = STREAM_TO_KEY[stream];
  const index = data[key].findIndex((e) => e.id === id);
  if (index === -1) {
    throw new NotFoundError(`No ${stream} entry with id ${id}`);
  }
  const nextList = data[key].filter((e) => e.id !== id);
  return { ...data, [key]: nextList };
}

export function entriesForDate(data: Data, dateStr: string): EntryWithStream[] {
  const merged: EntryWithStream[] = STREAMS.flatMap((stream) =>
    data[STREAM_TO_KEY[stream]]
      .filter((e) => e.timestamp.startsWith(dateStr))
      .map((e) => ({ ...e, stream }))
  );
  merged.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return merged;
}

export function computeSummary(data: Data): SummaryRow[] {
  const totals = new Map<string, SummaryRow>();

  const addTo = (list: Entry[], field: 'foodEatenGrams' | 'fluidDrunkGrams') => {
    for (const entry of list) {
      const date = entry.timestamp.slice(0, 10);
      const row = totals.get(date) ?? { date, foodEatenGrams: 0, fluidDrunkGrams: 0 };
      row[field] += entry.amountGrams;
      totals.set(date, row);
    }
  };

  addTo(data.foodEaten, 'foodEatenGrams');
  addTo(data.fluidDrunk, 'fluidDrunkGrams');

  return [...totals.values()].sort((a, b) => b.date.localeCompare(a.date));
}
