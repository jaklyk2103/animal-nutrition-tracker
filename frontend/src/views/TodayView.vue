<script setup lang="ts">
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
} from '../api/client';
import EntryFormTabs from '../components/EntryFormTabs.vue';
import DaySummary from '../components/DaySummary.vue';
import EntryList, { type ListEntry } from '../components/EntryList.vue';
import { useEntryEditing } from '../composables/useEntryEditing';
import { strings } from '../strings';

const entries = ref<Entry[]>([]);
const todayFood = ref<LabelAmount[]>([]);
const todayDrink = ref<LabelAmount[]>([]);
const foodLabels = ref<string[]>([]);
const drinkLabels = ref<string[]>([]);
const error = ref('');
const entriesLoading = ref(true);
const summaryLoading = ref(true);

const labelOptionsByType = computed<Record<EntryType, string[]>>(() => ({
  FOOD: foodLabels.value,
  DRINK: drinkLabels.value,
}));

const contextHintByType = computed<Record<EntryType, string>>(() => ({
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
    entries.value = await getEntries(localDateString());
  } finally {
    entriesLoading.value = false;
  }
}

async function loadTodaySummary() {
  try {
    const todayLocal = localDateString();
    const summary = await getSummary();
    const today = summary.find((row) => row.date === todayLocal);
    todayFood.value = today?.food ?? [];
    todayDrink.value = today?.drink ?? [];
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

async function submit(
  role: Role,
  payload: {
    type: EntryType;
    description: string;
    timestamp: string;
    nettoWeightGrams?: number;
    grossWeightGrams?: number;
  }
) {
  try {
    error.value = '';
    await createEntry(role, payload);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.errors.saveEntry;
  }
}

const { handleEdit, handleDelete } = useEntryEditing(refresh, (msg) => {
  error.value = msg;
});

onMounted(refresh);
</script>

<template>
  <div class="space-y-4">
    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

    <DaySummary :food="todayFood" :drink="todayDrink" :loading="summaryLoading" />

    <EntryFormTabs
      :label-options-by-type="labelOptionsByType"
      :context-hint-by-type="contextHintByType"
      @submit="(role, payload) => submit(role, payload)"
    />

    <EntryList :entries="(entries as ListEntry[])" :loading="entriesLoading" @edit="handleEdit" @delete="handleDelete" />
  </div>
</template>
