import type { EntryRepository } from './repository';

export const ROLES = ['prepared', 'consumed', 'excreted'] as const;
export type Role = (typeof ROLES)[number];

/** Nutrition entry types: what was prepared or consumed. */
export const TYPES = ['FOOD', 'DRINK', 'SNACK'] as const;
/** Excretion entry types: a bare log that it happened, with no description or amount. */
export const EXCRETION_TYPES = ['PEE', 'POOP', 'VOMIT'] as const;
export type EntryType = (typeof TYPES)[number] | (typeof EXCRETION_TYPES)[number];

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

/** One aggregated row of consumed entries: total per (day, type, description). */
export interface ConsumptionTotal {
  date: string;
  type: EntryType;
  description: string;
  grams: number;
  pieceCount: number;
}

export function isValidRole(role: string): role is Role {
  return (ROLES as readonly string[]).includes(role);
}

/** Only nutrition types have labels, so label lookups use this rather than isValidEntryType. */
export function isValidType(type: unknown): type is (typeof TYPES)[number] {
  return (TYPES as readonly unknown[]).includes(type);
}

function isValidExcretionType(type: unknown): type is (typeof EXCRETION_TYPES)[number] {
  return (EXCRETION_TYPES as readonly unknown[]).includes(type);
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

export function recentLabelCutoff(now: Date, windowHours: number = RECENT_LABEL_WINDOW_HOURS): Date {
  return new Date(now.getTime() - windowHours * 60 * 60 * 1000);
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export async function validateEntryPayload(
  role: string,
  payload: unknown,
  repo: EntryRepository,
  options: { animalId: string; existing?: Entry; now?: Date; entryTimestamp?: string }
): Promise<EntryPayload> {
  if (!isValidRole(role)) {
    throw new ValidationError(`Unknown role: ${role}`);
  }
  const { type, description, nettoWeightGrams, grossWeightGrams, pieceCount } = (payload ?? {}) as Record<
    string,
    unknown
  >;

  if (role === 'excreted') {
    if (!isValidExcretionType(type)) {
      throw new ValidationError('type must be PEE, POOP or VOMIT');
    }
    if (nettoWeightGrams !== undefined || grossWeightGrams !== undefined || pieceCount !== undefined) {
      throw new ValidationError('excretion entries cannot have an amount');
    }
    return { type, description: '' };
  }

  if (!isValidType(type)) {
    throw new ValidationError('type must be FOOD, DRINK or SNACK');
  }
  if (typeof description !== 'string' || description.trim() === '') {
    throw new ValidationError('description is required and must be a non-empty string');
  }
  const trimmedDescription = description.trim();
  const now = options.now ?? new Date();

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
    if (!isPositiveNumber(pieceCount)) {
      throw new ValidationError('pieceCount must be a positive number');
    }
    return { type, description: trimmedDescription, pieceCount };
  }

  const hasNetto = nettoWeightGrams !== undefined;
  const hasGross = grossWeightGrams !== undefined;
  if (hasNetto === hasGross) {
    throw new ValidationError('exactly one of nettoWeightGrams or grossWeightGrams is required');
  }
  if (hasNetto && !isPositiveNumber(nettoWeightGrams)) {
    throw new ValidationError('nettoWeightGrams must be a positive number');
  }
  if (hasGross && !isPositiveNumber(grossWeightGrams)) {
    throw new ValidationError('grossWeightGrams must be a positive number');
  }

  if (role === 'consumed' && options.existing?.description !== trimmedDescription) {
    const labels = await repo.recentLabels(options.animalId, type, recentLabelCutoff(now));
    if (!labels.includes(trimmedDescription)) {
      throw new ValidationError(`description must match a recently used ${type} label`);
    }
  }

  if (hasGross && role === 'consumed') {
    const predecessor = await repo.findChainPredecessor(
      options.animalId,
      type,
      trimmedDescription,
      options.entryTimestamp ?? now.toISOString(),
      options.existing?.id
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

export function buildSummary(totals: ConsumptionTotal[]): SummaryRow[] {
  const byDate = new Map<string, SummaryRow>();
  for (const total of totals) {
    const row = byDate.get(total.date) ?? { date: total.date, food: [], drink: [], snacks: [] };
    if (total.type === 'SNACK') {
      row.snacks.push({ description: total.description, pieceCount: total.pieceCount });
    } else if (total.type === 'FOOD') {
      row.food.push({ description: total.description, grams: total.grams });
    } else {
      row.drink.push({ description: total.description, grams: total.grams });
    }
    byDate.set(total.date, row);
  }
  const rows = [...byDate.values()];
  for (const row of rows) {
    row.food.sort((a, b) => b.grams - a.grams);
    row.drink.sort((a, b) => b.grams - a.grams);
    row.snacks.sort((a, b) => b.pieceCount - a.pieceCount);
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
