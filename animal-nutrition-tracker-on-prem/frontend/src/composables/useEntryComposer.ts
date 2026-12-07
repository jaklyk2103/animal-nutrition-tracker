import { computed, ref, type Ref } from 'vue';
import { createEntry, getLabels, type Entry, type EntryType, type Role } from '../api/client';
import type { EarlierToiletEntry, SubmitPayload } from '../components/EntryForm.vue';
import type { SubmitStatus } from '../components/EntryList.vue';
import { strings } from '../strings';
import { describeFood, nextMixNumber } from '../foodTypes';

const STATUS_RESET_DELAY_MS = 2500;

/**
 * State and actions behind the "new entry" button of a screen showing one day's entries: the
 * composer's open flag, the suggestions it offers, and saving an entry to that day.
 */
export function useEntryComposer(options: {
  entries: Ref<Entry[]>;
  /** The day new entries belong to. */
  day: () => string;
  refresh: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const { entries, day, refresh, onError } = options;

  const composerOpen = ref(false);
  const foodLabels = ref<string[]>([]);
  const drinkLabels = ref<string[]>([]);
  const submitStatus = ref<SubmitStatus>('idle');

  const labelOptionsByType = computed<Partial<Record<EntryType, string[]>>>(() => ({
    FOOD: foodLabels.value,
    DRINK: drinkLabels.value,
  }));

  function describeLatestPrepared(type: EntryType): string {
    const matches = entries.value.filter((e) => e.role === 'prepared' && e.type === type);
    if (matches.length === 0) return '';
    const latest = matches[matches.length - 1];
    const weight =
      latest.nettoWeightGrams !== undefined
        ? `${latest.nettoWeightGrams}${strings.units.grams}`
        : `${strings.form.grossPrefix} ${latest.grossWeightGrams}${strings.units.grams}`;
    const name = type === 'FOOD' ? describeFood(latest.description) : latest.description;
    return `${strings.form.mostRecentPrepared}: ${name} (${weight})`;
  }

  const contextHintByType = computed<Partial<Record<EntryType, string>>>(() => ({
    FOOD: describeLatestPrepared('FOOD'),
    DRINK: describeLatestPrepared('DRINK'),
  }));

  // Mixes are numbered within the day: the next one is one more than the highest prepared so far.
  const nextMix = computed(() =>
    nextMixNumber(entries.value.filter((e) => e.role === 'prepared' && e.type === 'FOOD').map((e) => e.description))
  );

  // Toilet entries of the day, oldest first, so the toilet form can show what is already there.
  const earlierToilet = computed<EarlierToiletEntry[]>(() =>
    entries.value.filter((e) => e.role === 'excreted').sort((a, b) => a.timestamp.localeCompare(b.timestamp))
  );

  async function loadLabels() {
    foodLabels.value = await getLabels('FOOD');
    drinkLabels.value = await getLabels('DRINK');
  }

  function settleSubmitStatus(status: SubmitStatus) {
    submitStatus.value = status;
    setTimeout(() => {
      submitStatus.value = 'idle';
    }, STATUS_RESET_DELAY_MS);
  }

  async function submit(role: Role, payload: SubmitPayload) {
    // The form goes away at once; the request's progress shows in the entries heading.
    composerOpen.value = false;
    submitStatus.value = 'pending';
    try {
      onError('');
      await createEntry(role, { ...payload, day: day() });
      await refresh();
      settleSubmitStatus('success');
    } catch (err) {
      onError(err instanceof Error ? err.message : strings.errors.saveEntry);
      settleSubmitStatus('error');
    }
  }

  return { composerOpen, labelOptionsByType, contextHintByType, earlierToilet, nextMix, submitStatus, loadLabels, submit };
}
