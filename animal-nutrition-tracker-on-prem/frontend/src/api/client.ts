import { getAccessToken, logout } from '../auth/keycloak';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function localTimeString(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function combineLocalDateAndTime(dateStr: string, timeStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

export type EntryType = 'FOOD' | 'DRINK' | 'SNACK' | 'PEE' | 'POOP' | 'VOMIT';
/** What the animal's log row is: nutrition is prepared or consumed, excretion is a bare event. */
export type Role = 'prepared' | 'consumed' | 'excreted';
/** Entry types that carry a label and an amount, as opposed to PEE, POOP and VOMIT. */
export type NutritionType = 'FOOD' | 'DRINK' | 'SNACK';

export interface EntryPayload {
  type: EntryType;
  description: string;
  timestamp?: string;
  day?: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
  pieceCount?: number;
}

export interface Entry extends EntryPayload {
  id: string;
  timestamp: string;
  role?: Role;
}

export interface LabelAmount {
  description: string;
  grams: number;
}

export interface SnackAmount {
  description: string;
  pieceCount: number;
}

export type Species = 'cat' | 'dog' | 'other';
export type MemberRole = 'owner' | 'member';
export type MemberStatus = 'pending' | 'active';

export interface Member {
  email: string;
  role: MemberRole;
  status: MemberStatus;
}

export interface Factors {
  kcalPer100gDry: number;
  kcalPer100gWet: number;
  waterPercentDry: number;
  waterPercentWet: number;
}

/** An animal as the logged-in user sees it: their own role/status plus the people on it. */
export interface Animal {
  id: string;
  name: string;
  species: Species;
  factors: Factors;
  role: MemberRole;
  status: MemberStatus;
  members: Member[];
}

export interface SummaryRow {
  date: string;
  food: LabelAmount[];
  drink: LabelAmount[];
  snacks: SnackAmount[];
}

let selectedAnimalId: string | null = null;

export function setSelectedAnimalId(id: string | null): void {
  selectedAnimalId = id;
}

/** Prefixes a path with the animal that is currently selected. */
function animalPath(path: string): string {
  if (!selectedAnimalId) {
    throw new Error('No animal selected');
  }
  return `/animals/${selectedAnimalId}${path}`;
}

async function request<T>(path: string, options: RequestInit = {}, isRetry = false): Promise<T> {
  const token = await getAccessToken(isRetry);
  const headers = { ...(options.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (response.status === 401 && !isRetry) {
    return request<T>(path, options, true);
  }
  if (!response.ok) {
    if (response.status === 401) {
      logout();
    }
    const body = await response.json().catch(() => null);
    const message =
      body && typeof body.error === 'string'
        ? body.error
        : `Request to ${path} failed with status ${response.status}`;
    throw new Error(message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export function getAnimals(): Promise<Animal[]> {
  return request<Animal[]>('/animals');
}

export interface AnimalPayload {
  name: string;
  species: Species;
  factors?: Factors;
}

export function createAnimal(payload: AnimalPayload): Promise<Animal> {
  return request<Animal>('/animals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateAnimal(id: string, payload: Partial<AnimalPayload>): Promise<Animal> {
  return request<Animal>(`/animals/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteAnimal(id: string): Promise<void> {
  return request<void>(`/animals/${id}`, { method: 'DELETE' });
}

export function inviteMember(animalId: string, email: string): Promise<Animal> {
  return request<Animal>(`/animals/${animalId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

/** Removes a person, revokes an invitation, or (for your own email) leaves the animal. */
export function removeMember(animalId: string, email: string): Promise<void> {
  return request<void>(`/animals/${animalId}/members/${encodeURIComponent(email)}`, { method: 'DELETE' });
}

export function acceptInvitation(animalId: string): Promise<Animal> {
  return request<Animal>(`/animals/${animalId}/accept`, { method: 'POST' });
}

export function declineInvitation(animalId: string): Promise<void> {
  return request<void>(`/animals/${animalId}/decline`, { method: 'POST' });
}

export function getEntries(date?: string): Promise<Entry[]> {
  const params = new URLSearchParams();
  if (date) {
    params.set('date', date);
  }
  params.set('tzOffsetMinutes', String(new Date().getTimezoneOffset()));
  return request<Entry[]>(animalPath(`/entries?${params.toString()}`));
}

export function getSummary(): Promise<SummaryRow[]> {
  const params = new URLSearchParams({ tzOffsetMinutes: String(new Date().getTimezoneOffset()) });
  return request<SummaryRow[]>(animalPath(`/summary?${params.toString()}`));
}

export function getLabels(type: NutritionType): Promise<string[]> {
  return request<string[]>(animalPath(`/labels?type=${type}`));
}

export function createEntry(role: Role, payload: EntryPayload): Promise<Entry> {
  return request<Entry>(animalPath(`/entries/${role}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateEntry(role: Role, id: string, payload: EntryPayload): Promise<Entry> {
  return request<Entry>(animalPath(`/entries/${role}/${id}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteEntry(role: Role, id: string): Promise<void> {
  return request<void>(animalPath(`/entries/${role}/${id}`), { method: 'DELETE' });
}
