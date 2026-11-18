<script setup lang="ts">
import { selectedAnimal } from '../animals/store';
import { ref, computed, onMounted } from 'vue';
import {
  getEntries,
  getSummary,
  getLabels,
  createEntry,
  localDateString,
  type Entry,
  type EntryType,
  type Role,
  type LabelAmount,
  type SnackAmount,
} from '../api/client';
import EntryComposer from '../components/EntryComposer.vue';
import DaySummary from '../components/DaySummary.vue';
import EntryList, { type ListEntry } from '../components/EntryList.vue';
import { useEntryEditing } from '../composables/useEntryEditing';
import { strings } from '../strings';
import {
  isDayFinished,
  effectiveDate,
  finishDay,
  undoFinishDay,
  nextLocalDateString,
} from '../dayFinish';
import CheckIcon from '../components/icons/CheckIcon.vue';
import XMarkIcon from '../components/icons/XMarkIcon.vue';
import PlusIcon from '../components/icons/PlusIcon.vue';
import type { SubmitStatus } from '../components/EntryForm.vue';

const STATUS_RESET_DELAY_MS = 2500;
// Leaves the success tick visible for a moment before the composer closes itself.
const SUCCESS_CLOSE_DELAY_MS = 700;

const composerOpen = ref(false);
const entries = ref<Entry[]>([]);
const todayFood = ref<LabelAmount[]>([]);
const todayDrink = ref<LabelAmount[]>([]);
const todaySnacks = ref<SnackAmount[]>([]);
const foodLabels = ref<string[]>([]);
const drinkLabels = ref<string[]>([]);
const error = ref('');
const entriesLoading = ref(true);
const summaryLoading = ref(true);

const labelOptionsByType = computed<Partial<Record<EntryType, string[]>>>(() => ({
  FOOD: foodLabels.value,
  DRINK: drinkLabels.value,
}));

const contextHintByType = computed<Partial<Record<EntryType, string>>>(() => ({
  FOOD: describeLatestPrepared('FOOD'),
  DRINK: describeLatestPrepared('DRINK'),
}));

function describeLatestPrepared(type: EntryType): string {
  const matches = entries.value.filter((e) => e.role === 'prepared' && e.type === type);
  if (matches.length === 0) return '';
  const latest = matches[matches.length - 1];
  const weight =
    latest.nettoWeightGrams !== undefined
      ? `${latest.nettoWeightGrams}${strings.units.grams}`
      : `${strings.form.grossPrefix} ${latest.grossWeightGrams}${strings.units.grams}`;
  return `${strings.form.mostRecentPrepared}: ${latest.description} (${weight})`;
}

async function loadEntries() {
  try {
    entries.value = await getEntries(effectiveDate.value);
  } finally {
    entriesLoading.value = false;
  }
}

async function loadTodaySummary() {
  try {
    const summary = await getSummary();
    const effectiveRow = summary.find((row) => row.date === effectiveDate.value);
    todayFood.value = effectiveRow?.food ?? [];
    todayDrink.value = effectiveRow?.drink ?? [];
    todaySnacks.value = effectiveRow?.snacks ?? [];
  } finally {
    summaryLoading.value = false;
  }
}

async function loadLabels() {
  foodLabels.value = await getLabels('FOOD');
  drinkLabels.value = await getLabels('DRINK');
}

async function refresh() {
  try {
    error.value = '';
    await Promise.all([loadEntries(), loadTodaySummary(), loadLabels()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.errors.loadData;
  }
}

const preparedStatus = ref<SubmitStatus>('idle');
const consumedStatus = ref<SubmitStatus>('idle');
const submitStatusByRole: Record<Role, typeof preparedStatus> = {
  prepared: preparedStatus,
  consumed: consumedStatus,
};

function settleSubmitStatus(role: Role, status: SubmitStatus) {
  submitStatusByRole[role].value = status;
  setTimeout(() => {
    submitStatusByRole[role].value = 'idle';
  }, STATUS_RESET_DELAY_MS);
}

async function submit(
  role: Role,
  payload: {
    type: EntryType;
    description: string;
    timestamp: string;
    nettoWeightGrams?: number;
    grossWeightGrams?: number;
    pieceCount?: number;
  }
) {
  submitStatusByRole[role].value = 'pending';
  try {
    error.value = '';
    await createEntry(role, { ...payload, day: effectiveDate.value });
    await refresh();
    settleSubmitStatus(role, 'success');
    setTimeout(() => {
      composerOpen.value = false;
    }, SUCCESS_CLOSE_DELAY_MS);
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.errors.saveEntry;
    settleSubmitStatus(role, 'error');
  }
}

const confirmingFinishDay = ref(false);

async function handleConfirmFinishDay() {
  confirmingFinishDay.value = false;
  finishDay();
  await refresh();
}

async function handleUndoFinishDay() {
  undoFinishDay();
  await refresh();
}

const { handleEdit, handleDelete } = useEntryEditing(refresh, (msg) => {
  error.value = msg;
});

onMounted(refresh);
</script>

<template>
  <div class="space-y-4">
    <p v-if="error && !composerOpen" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

    <div
      v-if="isDayFinished"
      data-testid="day-finished-banner"
      class="space-y-1 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800"
    >
      <p>
        {{ strings.dayFinish.bannerPrefix }} <span class="font-medium">{{ effectiveDate }}</span>
        <button
          type="button"
          data-testid="undo-finish-day-button"
          class="ml-2 font-medium underline"
          @click="handleUndoFinishDay"
        >
          {{ strings.dayFinish.undo }}
        </button>
      </p>
      <router-link
        :to="{ name: 'day-detail', params: { date: localDateString() } }"
        data-testid="finished-day-link"
        class="block underline"
      >
        {{ strings.dayFinish.viewFinishedDay }}
      </router-link>
    </div>
    <div
      v-else-if="confirmingFinishDay"
      data-testid="finish-day-confirmation"
      class="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800"
    >
      <p>
        {{ strings.dayFinish.confirmQuestion }}
        <span class="font-medium">{{ nextLocalDateString(localDateString()) }}</span>
      </p>
      <button
        type="button"
        data-testid="confirm-finish-day-button"
        :aria-label="strings.dayFinish.confirm"
        :title="strings.dayFinish.confirm"
        class="flex h-9 w-9 items-center justify-center rounded-md text-amber-700 hover:bg-amber-100"
        @click="handleConfirmFinishDay"
      >
        <CheckIcon />
      </button>
      <button
        type="button"
        data-testid="cancel-finish-day-button"
        :aria-label="strings.dayFinish.cancel"
        :title="strings.dayFinish.cancel"
        class="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
        @click="confirmingFinishDay = false"
      >
        <XMarkIcon />
      </button>
    </div>
    <button
      v-else
      type="button"
      data-testid="finish-day-button"
      class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm"
      @click="confirmingFinishDay = true"
    >
      {{ strings.dayFinish.finish }}
    </button>

    <DaySummary
      :heading="strings.summary.today"
      :factors="selectedAnimal?.factors"
      :food="todayFood"
      :drink="todayDrink"
      :snacks="todaySnacks"
      :loading="summaryLoading"
      :show-totals="true"
    />

    <EntryList :entries="(entries as ListEntry[])" :loading="entriesLoading" :date="effectiveDate" @edit="handleEdit" @delete="handleDelete" />

    <button
      type="button"
      data-testid="new-entry-fab"
      :aria-label="strings.composer.add"
      :title="strings.composer.add"
      class="fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 active:bg-indigo-800 bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] md:bottom-6 md:right-6"
      @click="composerOpen = true"
    >
      <PlusIcon />
    </button>

    <EntryComposer
      v-if="composerOpen"
      :error="error"
      :label-options-by-type="labelOptionsByType"
      :context-hint-by-type="contextHintByType"
      :prepared-status="preparedStatus"
      :consumed-status="consumedStatus"
      @close="composerOpen = false"
      @submit="submit"
    />
  </div>
</template>
