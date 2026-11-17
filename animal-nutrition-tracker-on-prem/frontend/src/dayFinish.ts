import { computed, ref } from 'vue';
import { localDateString } from './api/client';

const STORAGE_KEY = 'animal-nutrition-tracker:dayFinishedOn';

export function detectInitialDayFinishedOn(
  storage: Pick<Storage, 'getItem'> = localStorage
): string | null {
  return storage.getItem(STORAGE_KEY);
}

export function nextLocalDateString(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return localDateString(new Date(year, month - 1, day + 1));
}

let storageKey = STORAGE_KEY;

export const dayFinishedOn = ref<string | null>(detectInitialDayFinishedOn());

/** "Finish day" is remembered per animal, so switching animals switches it too. */
export function useDayFinishFor(animalId: string): void {
  storageKey = `${STORAGE_KEY}:${animalId}`;
  dayFinishedOn.value = detectInitialDayFinishedOn({ getItem: () => localStorage.getItem(storageKey) });
}

export const isDayFinished = computed(() => dayFinishedOn.value === localDateString());

export const effectiveDate = computed(() => {
  const today = localDateString();
  return isDayFinished.value ? nextLocalDateString(today) : today;
});

export function finishDay(): void {
  const today = localDateString();
  dayFinishedOn.value = today;
  localStorage.setItem(storageKey, today);
}

export function undoFinishDay(): void {
  dayFinishedOn.value = null;
  localStorage.removeItem(storageKey);
}
