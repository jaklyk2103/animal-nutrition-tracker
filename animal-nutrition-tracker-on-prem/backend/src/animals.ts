import { ValidationError } from './entries';

export class ForbiddenError extends Error {}
export class ConflictError extends Error {}

export const SPECIES = ['cat', 'dog', 'other'] as const;
export type Species = (typeof SPECIES)[number];

export type MemberRole = 'owner' | 'member';
export type MemberStatus = 'pending' | 'active';

export interface Member {
  email: string;
  role: MemberRole;
  status: MemberStatus;
}

/** Nutrition values the calorie and fluid totals are computed from. */
export interface Factors {
  kcalPer100gDry: number;
  kcalPer100gWet: number;
  waterPercentDry: number;
  waterPercentWet: number;
}

export const DEFAULT_FACTORS: Factors = {
  kcalPer100gDry: 350,
  kcalPer100gWet: 100,
  waterPercentDry: 6,
  waterPercentWet: 75,
};

const FACTOR_LIMITS: Record<keyof Factors, number> = {
  kcalPer100gDry: 1000,
  kcalPer100gWet: 1000,
  waterPercentDry: 100,
  waterPercentWet: 100,
};

export interface Animal {
  id: string;
  name: string;
  species: Species;
  factors: Factors;
}

/** An animal as seen by one user: their own role/status plus everybody who is on it. */
export interface AnimalView extends Animal {
  role: MemberRole;
  status: MemberStatus;
  members: Member[];
}

export interface Identity {
  sub: string;
  email: string;
}

export interface AnimalPayload {
  name: string;
  species: Species;
  factors: Factors;
}

export function normalizeEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new ValidationError('a valid email address is required');
  }
  return email;
}

function validateFactors(value: unknown, defaults: Factors): Factors {
  const given = (value ?? {}) as Record<string, unknown>;
  const result = { ...defaults };
  for (const key of Object.keys(FACTOR_LIMITS) as (keyof Factors)[]) {
    if (given[key] === undefined) continue;
    const number = given[key];
    if (typeof number !== 'number' || !Number.isFinite(number) || number < 0 || number > FACTOR_LIMITS[key]) {
      throw new ValidationError(`${key} must be a number between 0 and ${FACTOR_LIMITS[key]}`);
    }
    result[key] = number;
  }
  return result;
}

export function validateAnimalPayload(payload: unknown, defaults?: Partial<AnimalPayload>): AnimalPayload {
  const { name, species, factors } = (payload ?? {}) as Record<string, unknown>;
  const finalName = name ?? defaults?.name;
  const finalSpecies = species ?? defaults?.species ?? 'cat';
  if (typeof finalName !== 'string' || finalName.trim() === '' || finalName.trim().length > 60) {
    throw new ValidationError('name is required and must be 1-60 characters');
  }
  if (!(SPECIES as readonly unknown[]).includes(finalSpecies)) {
    throw new ValidationError(`species must be one of: ${SPECIES.join(', ')}`);
  }
  return {
    name: finalName.trim(),
    species: finalSpecies as Species,
    factors: validateFactors(factors, defaults?.factors ?? DEFAULT_FACTORS),
  };
}
