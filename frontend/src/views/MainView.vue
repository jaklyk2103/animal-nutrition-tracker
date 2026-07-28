<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  getEntries,
  getSummary,
  getLabels,
  createEntry,
  updateEntry as apiUpdateEntry,
  deleteEntry as apiDeleteEntry,
  localDateString,
  type Entry,
  type EntryType,
  type Role,
} from '../api/client';
import EntryForm from '../components/EntryForm.vue';
import TodayTotals from '../components/TodayTotals.vue';
import EntryList, { type ListEntry } from '../components/EntryList.vue';

const entries = ref<Entry[]>([]);
const foodConsumedGrams = ref(0);
const drinkConsumedGrams = ref(0);
const foodLabels = ref<string[]>([]);
const drinkLabels = ref<string[]>([]);
const error = ref('');

const lastFoodPreparedLabel = computed(() => describeLatestPrepared('FOOD'));
const lastDrinkPreparedLabel = computed(() => describeLatestPrepared('DRINK'));

function describeLatestPrepared(type: EntryType): string {
  const matches = entries.value.filter((e) => e.role === 'prepared' && e.type === type);
  if (matches.length === 0) return '';
  const latest = matches[matches.length - 1];
  const weight =
    latest.nettoWeightGrams !== undefined ? `${latest.nettoWeightGrams}g` : `gross ${latest.grossWeightGrams}g`;
  return `Most recent: ${latest.description} (${weight})`;
}

async function loadEntries() {
  entries.value = await getEntries(localDateString());
}

async function loadTodaySummary() {
  const todayLocal = localDateString();
  const summary = await getSummary();
  const today = summary.find((row) => row.date === todayLocal);
  foodConsumedGrams.value = today?.foodConsumedGrams ?? 0;
  drinkConsumedGrams.value = today?.drinkConsumedGrams ?? 0;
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
    error.value = err instanceof Error ? err.message : 'Failed to load data';
  }
}

async function submit(
  role: Role,
  type: EntryType,
  payload: { description: string; nettoWeightGrams?: number; grossWeightGrams?: number }
) {
  try {
    error.value = '';
    await createEntry(role, { type, ...payload });
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to save entry';
  }
}

async function handleEdit(entry: ListEntry) {
  const current = entry.nettoWeightGrams ?? entry.grossWeightGrams ?? 0;
  const input = Number(prompt('New amount (g):', String(current)));
  if (!Number.isFinite(input) || input <= 0) return;
  const type = entry.type as EntryType;
  const payload =
    entry.nettoWeightGrams !== undefined
      ? { type, description: entry.description, nettoWeightGrams: input }
      : { type, description: entry.description, grossWeightGrams: input };
  try {
    error.value = '';
    await apiUpdateEntry(entry.role as Role, entry.id, payload);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to update entry';
  }
}

async function handleDelete({ role, id }: { role: string; id: string }) {
  try {
    error.value = '';
    await apiDeleteEntry(role as Role, id);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to delete entry';
  }
}

onMounted(refresh);
</script>

<template>
  <div>
    <p v-if="error" class="error">{{ error }}</p>
    <TodayTotals :food-consumed-grams="foodConsumedGrams" :drink-consumed-grams="drinkConsumedGrams" />

    <EntryForm label="Food prepared" submit-label="Log prepared" @submit="(payload) => submit('prepared', 'FOOD', payload)" />
    <EntryForm
      label="Food consumed"
      description-mode="select"
      :label-options="foodLabels"
      :context-label="lastFoodPreparedLabel"
      submit-label="Log consumed"
      @submit="(payload) => submit('consumed', 'FOOD', payload)"
    />
    <EntryForm label="Drink prepared" submit-label="Log prepared" @submit="(payload) => submit('prepared', 'DRINK', payload)" />
    <EntryForm
      label="Drink consumed"
      description-mode="select"
      :label-options="drinkLabels"
      :context-label="lastDrinkPreparedLabel"
      submit-label="Log consumed"
      @submit="(payload) => submit('consumed', 'DRINK', payload)"
    />

    <h2>Today</h2>
    <EntryList :entries="(entries as ListEntry[])" @edit="handleEdit" @delete="handleDelete" />
  </div>
</template>

<style scoped>
.error {
  color: #b91c1c;
}
</style>
