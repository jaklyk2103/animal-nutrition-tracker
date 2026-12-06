import type { EntryType, Role } from './api/client';

/** One thing the user can log from the "What happened?" picker. */
export type KindId = 'prepared-food' | 'prepared-drink' | 'ate' | 'snack' | 'pee' | 'poop' | 'vomit';

export interface EntryKind {
  id: KindId;
  group: 'nutrition' | 'toilet' | 'other';
  /** Which icon and colours represent it. */
  look: IconLook;
}

export type IconLook = 'food' | 'drink' | 'ate' | 'snack' | 'pee' | 'poop' | 'vomit';

export const ENTRY_KINDS: EntryKind[] = [
  { id: 'prepared-food', group: 'nutrition', look: 'food' },
  { id: 'prepared-drink', group: 'nutrition', look: 'drink' },
  { id: 'ate', group: 'nutrition', look: 'ate' },
  { id: 'snack', group: 'nutrition', look: 'snack' },
  { id: 'pee', group: 'toilet', look: 'pee' },
  { id: 'poop', group: 'toilet', look: 'poop' },
  { id: 'vomit', group: 'other', look: 'vomit' },
];

/** Tailwind classes for the rounded square an icon sits in. */
export const LOOK_CLASSES: Record<IconLook, string> = {
  food: 'bg-amber-100 text-amber-800',
  drink: 'bg-sky-100 text-sky-800',
  ate: 'bg-indigo-100 text-indigo-800',
  snack: 'bg-rose-100 text-rose-800',
  pee: 'bg-yellow-200 text-yellow-700',
  poop: 'bg-stone-200 text-stone-700',
  vomit: 'bg-lime-100 text-lime-800',
};

export function isToiletType(type: string): type is 'PEE' | 'POOP' | 'VOMIT' {
  return type === 'PEE' || type === 'POOP' || type === 'VOMIT';
}

/** The role every entry of a toilet kind is stored under. */
export const TOILET_ROLE: Role = 'excreted';
export const TOILET_TYPE: Record<'pee' | 'poop' | 'vomit', EntryType> = { pee: 'PEE', poop: 'POOP', vomit: 'VOMIT' };

/** The icon look of a stored toilet entry type. */
export const TOILET_TYPE_LOOK: Record<string, IconLook> = { PEE: 'pee', POOP: 'poop', VOMIT: 'vomit' };

export function isToiletKind(kind: string): kind is 'pee' | 'poop' | 'vomit' {
  return kind === 'pee' || kind === 'poop' || kind === 'vomit';
}
