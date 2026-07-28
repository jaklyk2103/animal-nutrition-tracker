import { updateEntry as apiUpdateEntry, deleteEntry as apiDeleteEntry, type EntryType, type Role } from '../api/client';
import type { ListEntry } from '../components/EntryList.vue';
import { strings } from '../strings';

export function useEntryEditing(refresh: () => Promise<void>, onError: (message: string) => void) {
  async function handleEdit(entry: ListEntry) {
    const current = entry.grossWeightGrams ?? entry.nettoWeightGrams ?? 0;
    const input = Number(prompt(strings.entryList.editPrompt, String(current)));
    if (!Number.isFinite(input) || input <= 0) return;
    const type = entry.type as EntryType;
    const payload =
      entry.grossWeightGrams !== undefined
        ? { type, description: entry.description, grossWeightGrams: input }
        : { type, description: entry.description, nettoWeightGrams: input };
    try {
      await apiUpdateEntry(entry.role as Role, entry.id, payload);
      await refresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : strings.errors.updateEntry);
    }
  }

  async function handleDelete({ role, id }: { role: string; id: string }) {
    try {
      await apiDeleteEntry(role as Role, id);
      await refresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : strings.errors.deleteEntry);
    }
  }

  return { handleEdit, handleDelete };
}
