const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface EntryPayload {
  description?: string;
  amountGrams: number;
}

export interface Entry extends EntryPayload {
  id: string;
  timestamp: string;
  stream?: string;
}

export interface SummaryRow {
  date: string;
  foodEatenGrams: number;
  fluidDrunkGrams: number;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, options);
  if (!response.ok) {
    throw new Error(`Request to ${path} failed with status ${response.status}`);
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

export function createEntry(stream: string, payload: EntryPayload): Promise<Entry> {
  return request<Entry>(`/entries/${stream}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateEntry(stream: string, id: string, payload: EntryPayload): Promise<Entry> {
  return request<Entry>(`/entries/${stream}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteEntry(stream: string, id: string): Promise<void> {
  return request<void>(`/entries/${stream}/${id}`, { method: 'DELETE' });
}
