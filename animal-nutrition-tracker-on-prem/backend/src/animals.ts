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

export interface Animal {
  id: string;
  name: string;
  species: Species;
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
}

export function normalizeEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new ValidationError('a valid email address is required');
  }
  return email;
}

export function validateAnimalPayload(payload: unknown, defaults?: Partial<AnimalPayload>): AnimalPayload {
  const { name, species } = (payload ?? {}) as Record<string, unknown>;
  const finalName = name ?? defaults?.name;
  const finalSpecies = species ?? defaults?.species ?? 'cat';
  if (typeof finalName !== 'string' || finalName.trim() === '' || finalName.trim().length > 60) {
    throw new ValidationError('name is required and must be 1-60 characters');
  }
  if (!(SPECIES as readonly unknown[]).includes(finalSpecies)) {
    throw new ValidationError(`species must be one of: ${SPECIES.join(', ')}`);
  }
  return { name: finalName.trim(), species: finalSpecies as Species };
}
