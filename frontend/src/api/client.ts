const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export type EntryType = 'FOOD' | 'DRINK';
export type Role = 'prepared' | 'consumed';

export interface EntryPayload {
  type: EntryType;
  description: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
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

export interface SummaryRow {
  date: string;
  food: LabelAmount[];
  drink: LabelAmount[];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, options);
  if (!response.ok) {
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

export function getEntries(date?: string): Promise<Entry[]> {
  const query = date ? `?date=${date}` : '';
  return request<Entry[]>(`/entries${query}`);
}

export function getSummary(): Promise<SummaryRow[]> {
  return request<SummaryRow[]>('/summary');
}

export function getLabels(type: EntryType): Promise<string[]> {
  return request<string[]>(`/labels?type=${type}`);
}

export function createEntry(role: Role, payload: EntryPayload): Promise<Entry> {
  return request<Entry>(`/entries/${role}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateEntry(role: Role, id: string, payload: EntryPayload): Promise<Entry> {
  return request<Entry>(`/entries/${role}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteEntry(role: Role, id: string): Promise<void> {
  return request<void>(`/entries/${role}/${id}`, { method: 'DELETE' });
}
