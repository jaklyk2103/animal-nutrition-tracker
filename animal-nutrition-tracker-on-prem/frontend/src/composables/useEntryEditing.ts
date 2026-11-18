import { updateEntry as apiUpdateEntry, deleteEntry as apiDeleteEntry, type EntryType, type Role } from '../api/client';
import type { EditSubmission } from '../components/EntryList.vue';
import { strings } from '../strings';

export function useEntryEditing(refresh: () => Promise<void>, onError: (message: string) => void) {
  async function handleEdit(submission: EditSubmission) {
    try {
      const base = {
        type: submission.type as EntryType,
        description: submission.description,
        timestamp: submission.timestamp,
      };
      const payload =
        submission.pieceCount !== undefined
          ? { ...base, pieceCount: submission.pieceCount }
          : submission.grossWeightGrams !== undefined
            ? { ...base, grossWeightGrams: submission.grossWeightGrams }
            : { ...base, nettoWeightGrams: submission.nettoWeightGrams };
      await apiUpdateEntry(submission.role as Role, submission.id, payload);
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
