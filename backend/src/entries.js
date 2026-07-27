export const STREAMS = ['food-prepared', 'food-eaten', 'fluid-poured', 'fluid-drunk'];

const STREAM_TO_KEY = {
  'food-prepared': 'foodPrepared',
  'food-eaten': 'foodEaten',
  'fluid-poured': 'fluidPoured',
  'fluid-drunk': 'fluidDrunk',
};

const STREAMS_WITH_DESCRIPTION = new Set(['food-prepared', 'fluid-poured']);

export class ValidationError extends Error {}
export class NotFoundError extends Error {}

export function isValidStream(stream) {
  return Object.prototype.hasOwnProperty.call(STREAM_TO_KEY, stream);
}

export function validateEntryPayload(stream, payload) {
  if (!isValidStream(stream)) {
    throw new ValidationError(`Unknown stream: ${stream}`);
  }
  const { amountGrams, description } = payload ?? {};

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

export function emptyData() {
  return { foodPrepared: [], foodEaten: [], fluidPoured: [], fluidDrunk: [] };
}

export function addEntry(data, stream, cleanedPayload, { id, timestamp }) {
  const key = STREAM_TO_KEY[stream];
  const entry = { id, timestamp, ...cleanedPayload };
  const next = { ...data, [key]: [...data[key], entry] };
  return { data: next, entry };
}

export function updateEntry(data, stream, id, cleanedPayload) {
  const key = STREAM_TO_KEY[stream];
  const index = data[key].findIndex((e) => e.id === id);
  if (index === -1) {
    throw new NotFoundError(`No ${stream} entry with id ${id}`);
  }
  const updatedEntry = { ...data[key][index], ...cleanedPayload };
  const nextList = [...data[key]];
  nextList[index] = updatedEntry;
  return { ...data, [key]: nextList };
}

export function deleteEntry(data, stream, id) {
  const key = STREAM_TO_KEY[stream];
  const index = data[key].findIndex((e) => e.id === id);
  if (index === -1) {
    throw new NotFoundError(`No ${stream} entry with id ${id}`);
  }
  const nextList = data[key].filter((e) => e.id !== id);
  return { ...data, [key]: nextList };
}

export function entriesForDate(data, dateStr) {
  const merged = STREAMS.flatMap((stream) =>
    data[STREAM_TO_KEY[stream]]
      .filter((e) => e.timestamp.startsWith(dateStr))
      .map((e) => ({ ...e, stream }))
  );
  merged.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return merged;
}

export function computeSummary(data) {
  const totals = new Map();

  const addTo = (list, field) => {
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
